const mongoose = require('mongoose');
const Product = require('../models/Product');
const StockTransaction = require('../models/StockTransaction');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendResponse } = require('../utils/apiResponse');
const { validateId, buildDateRange } = require('../utils/validators');
const { getStockStatus } = require('../utils/stockStatus');

const toObjectId = (id, name) => {
  validateId(id, name);
  return new mongoose.Types.ObjectId(id);
};

const money = (n) => Number((n || 0).toFixed(2));
const day = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');

// Product filters (category / single product)
const productFilter = (q) => {
  const f = {};
  if (q.categoryId) f.category = toObjectId(q.categoryId, 'category');
  if (q.productId) f._id = toObjectId(q.productId, 'product');
  return f;
};

// Transaction filters (date range / product / category)
const transactionFilter = async (q, type) => {
  const f = {};
  if (type) f.type = type;
  const range = buildDateRange(q.from, q.to);
  if (range) f.transactionDate = range;
  if (q.productId) {
    f.product = toObjectId(q.productId, 'product');
  } else if (q.categoryId) {
    const ids = await Product.find({ category: toObjectId(q.categoryId, 'category') }).distinct('_id');
    f.product = { $in: ids };
  }
  return f;
};

const productList = (filter) =>
  Product.find(filter).populate('category', 'name').populate('supplier', 'name').sort({ name: 1 }).lean();

const txnList = async (q, type) =>
  StockTransaction.find(await transactionFilter(q, type))
    .populate('performedBy', 'name')
    .populate('supplier', 'name')
    .sort({ transactionDate: -1 })
    .lean();

const productRow = (p) => [
  p.sku, p.name, p.category?.name || '', p.supplier?.name || '', p.unit,
  p.currentStock, p.minStockLevel, getStockStatus(p),
];

// Every report: columns + a function that returns rows
const REPORTS = {
  'current-inventory': {
    title: 'Current Inventory',
    columns: ['SKU', 'Product', 'Category', 'Supplier', 'Unit', 'Stock', 'Min Level', 'Status'],
    run: async (q) => (await productList(productFilter(q))).map(productRow),
  },
  'low-stock': {
    title: 'Low Stock',
    columns: ['SKU', 'Product', 'Category', 'Supplier', 'Unit', 'Stock', 'Min Level', 'Status'],
    run: async (q) => {
      const list = await productList({ ...productFilter(q), $expr: { $lte: ['$currentStock', '$minStockLevel'] } });
      return list.map(productRow);
    },
  },
  'out-of-stock': {
    title: 'Out of Stock',
    columns: ['SKU', 'Product', 'Category', 'Supplier', 'Unit', 'Min Level'],
    run: async (q) => (await productList({ ...productFilter(q), currentStock: 0 })).map((p) => [
      p.sku, p.name, p.category?.name || '', p.supplier?.name || '', p.unit, p.minStockLevel,
    ]),
  },
  'stock-in': {
    title: 'Stock In',
    columns: ['Date', 'SKU', 'Product', 'Quantity', 'Unit Cost', 'Supplier', 'Invoice No', 'Batch No', 'Performed By', 'Notes'],
    run: async (q) => (await txnList(q, 'IN')).map((t) => [
      day(t.transactionDate), t.sku, t.productName, t.quantity, t.purchaseDetails?.unitCost ?? '',
      t.supplier?.name || '', t.purchaseDetails?.invoiceNumber || '', t.purchaseDetails?.batchNo || '',
      t.performedBy?.name || '', t.notes,
    ]),
  },
  'stock-out': {
    title: 'Stock Out',
    columns: ['Date', 'SKU', 'Product', 'Quantity', 'Reason', 'Performed By', 'Notes'],
    run: async (q) => (await txnList(q, 'OUT')).map((t) => [
      day(t.transactionDate), t.sku, t.productName, t.quantity, t.reason, t.performedBy?.name || '', t.notes,
    ]),
  },
  movements: {
    title: 'Stock Movement History',
    columns: ['Date', 'Type', 'SKU', 'Product', 'Quantity', 'Before', 'After', 'Reason', 'Performed By', 'Notes'],
    run: async (q) => (await txnList(q)).map((t) => [
      day(t.transactionDate), t.type, t.sku, t.productName, t.quantity, t.quantityBefore, t.quantityAfter,
      t.reason, t.performedBy?.name || '', t.notes,
    ]),
  },
  category: {
    title: 'Category-wise Inventory',
    columns: ['Category', 'Products', 'Total Stock', 'Inventory Value (Cost)'],
    run: async (q) => {
      const rows = await Product.aggregate([
        { $match: productFilter(q) },
        {
          $group: {
            _id: '$category',
            products: { $sum: 1 },
            stock: { $sum: '$currentStock' },
            value: { $sum: { $multiply: ['$currentStock', '$purchasePrice'] } },
          },
        },
        { $lookup: { from: 'categories', localField: '_id', foreignField: '_id', as: 'cat' } },
        { $unwind: { path: '$cat', preserveNullAndEmptyArrays: true } },
        { $sort: { 'cat.name': 1 } },
      ]);
      return rows.map((r) => [r.cat?.name || 'Uncategorized', r.products, r.stock, money(r.value)]);
    },
  },
  valuation: {
    title: 'Inventory Valuation',
    columns: ['SKU', 'Product', 'Category', 'Stock', 'Purchase Price', 'Selling Price', 'Cost Value', 'Retail Value'],
    run: async (q) => {
      const list = await productList(productFilter(q));
      const rows = list.map((p) => [
        p.sku, p.name, p.category?.name || '', p.currentStock, p.purchasePrice, p.sellingPrice,
        money(p.currentStock * p.purchasePrice), money(p.currentStock * p.sellingPrice),
      ]);
      const totals = list.reduce(
        (acc, p) => {
          acc.cost += p.currentStock * p.purchasePrice;
          acc.retail += p.currentStock * p.sellingPrice;
          acc.stock += p.currentStock;
          return acc;
        },
        { cost: 0, retail: 0, stock: 0 }
      );
      rows.push(['TOTAL', '', '', totals.stock, '', '', money(totals.cost), money(totals.retail)]);
      return rows;
    },
  },
};


// Makes a value safe for CSV (quotes, commas, and spreadsheet formula injection)
const csvCell = (value) => {
  if (value === null || value === undefined) return '';
  let s = String(value);
  if (/^[=+\-@]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

// GET /api/reports/:type?from&to&categoryId&productId&format=csv|json (admin)
exports.generateReport = asyncHandler(async (req, res) => {
  const def = REPORTS[req.params.type];
  if (!def) throw new ApiError(404, `Unknown report type. Use one of: ${Object.keys(REPORTS).join(', ')}`);

  const rows = await def.run(req.query);

  if (req.query.format === 'csv') {
    const lines = [def.columns.map(csvCell).join(',')];
    rows.forEach((row) => lines.push(row.map(csvCell).join(',')));
    const fileName = `${req.params.type}-${new Date().toISOString().slice(0, 10)}.csv`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    return res.status(200).send(lines.join('\n'));
  }

  sendResponse(res, 200, 'Report generated', {
    type: req.params.type,
    title: def.title,
    columns: def.columns,
    rows,
    count: rows.length,
  });
});
