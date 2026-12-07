const Product = require('../models/Product');
const Supplier = require('../models/Supplier');
const StockTransaction = require('../models/StockTransaction');
const asyncHandler = require('../utils/asyncHandler');
const { sendResponse } = require('../utils/apiResponse');
const { getStockStatus } = require('../utils/stockStatus');

// GET /api/dashboard/stats - summary cards, calculated live from MongoDB
exports.getStats = asyncHandler(async (req, res) => {
  const [totalProducts, totalSuppliers, stockAgg, lowStock, outOfStock, valueAgg] = await Promise.all([
    Product.countDocuments(),
    Supplier.countDocuments(),
    Product.aggregate([{ $group: { _id: null, total: { $sum: '$currentStock' } } }]),
    Product.countDocuments({
      $expr: { $and: [{ $gt: ['$currentStock', 0] }, { $lte: ['$currentStock', '$minStockLevel'] }] },
    }),
    Product.countDocuments({ currentStock: 0 }),
    Product.aggregate([
      { $group: { _id: null, value: { $sum: { $multiply: ['$currentStock', '$purchasePrice'] } } } },
    ]),
  ]);

  sendResponse(res, 200, 'Dashboard stats fetched', {
    totalProducts,
    totalSuppliers,
    totalStock: stockAgg[0]?.total || 0,
    lowStock,
    outOfStock,
    inventoryValue: Number((valueAgg[0]?.value || 0).toFixed(2)),
  });
});

// GET /api/dashboard/charts - data for charts, recent activity and low-stock list
exports.getCharts = asyncHandler(async (req, res) => {
  const DAYS = 14;
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  start.setUTCDate(start.getUTCDate() - (DAYS - 1));

  const [stockOverview, flowRaw, categoryDistribution, recentActivity, lowStockRaw] = await Promise.all([
    Product.find().sort({ currentStock: -1 }).limit(10).select('name sku currentStock minStockLevel unit').lean(),

    StockTransaction.aggregate([
      { $match: { transactionDate: { $gte: start }, type: { $in: ['IN', 'OUT'] } } },
      {
        $group: {
          _id: {
            day: { $dateToString: { format: '%Y-%m-%d', date: '$transactionDate' } },
            type: '$type',
          },
          quantity: { $sum: '$quantity' },
        },
      },
    ]),

    Product.aggregate([
      { $group: { _id: '$category', products: { $sum: 1 }, stock: { $sum: '$currentStock' } } },
      { $lookup: { from: 'categories', localField: '_id', foreignField: '_id', as: 'cat' } },
      { $unwind: { path: '$cat', preserveNullAndEmptyArrays: true } },
      { $project: { _id: 0, name: { $ifNull: ['$cat.name', 'Uncategorized'] }, products: 1, stock: 1 } },
      { $sort: { products: -1 } },
    ]),

    StockTransaction.find()
      .sort({ createdAt: -1 })
      .limit(8)
      .populate('performedBy', 'name')
      .lean(),

    Product.find({ $expr: { $lte: ['$currentStock', '$minStockLevel'] } })
      .sort({ currentStock: 1 })
      .limit(8)
      .select('name sku currentStock minStockLevel unit')
      .lean(),
  ]);

  // Fill in every day so the chart has no gaps
  const stockFlow = [];
  for (let i = 0; i < DAYS; i++) {
    const d = new Date(start);
    d.setUTCDate(start.getUTCDate() + i);
    const key = d.toISOString().slice(0, 10);
    const inRow = flowRaw.find((r) => r._id.day === key && r._id.type === 'IN');
    const outRow = flowRaw.find((r) => r._id.day === key && r._id.type === 'OUT');
    stockFlow.push({
      date: key,
      stockIn: inRow ? inRow.quantity : 0,
      stockOut: outRow ? outRow.quantity : 0,
    });
  }

  sendResponse(res, 200, 'Dashboard charts fetched', {
    stockOverview,
    stockFlow,
    categoryDistribution,
    recentActivity,
    lowStockProducts: lowStockRaw.map((p) => ({ ...p, stockStatus: getStockStatus(p) })),
  });
});
