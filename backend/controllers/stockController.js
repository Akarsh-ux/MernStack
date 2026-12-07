const Product = require('../models/Product');
const Supplier = require('../models/Supplier');
const StockTransaction = require('../models/StockTransaction');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendResponse } = require('../utils/apiResponse');
const { createNotification, checkStockAlert } = require('../utils/stockAlerts');
const {
  requireFields,
  validateId,
  toPositiveInt,
  toNonNegative,
  toNonNegativeInt,
  parseDate,
  parsePagination,
  buildDateRange,
} = require('../utils/validators');

const OUT_REASONS = ['sale', 'damaged', 'expired', 'returned_to_supplier', 'internal_use', 'other'];

// POST /api/stock/in
// Uses one atomic update to increase stock, so two users cannot overwrite each other's changes.
exports.stockIn = asyncHandler(async (req, res) => {
  requireFields(req.body, ['productId', 'quantity']);
  const { productId, invoiceNumber = '', batchNo = '', notes = '' } = req.body;
  validateId(productId, 'product');

  const quantity = toPositiveInt(req.body.quantity, 'Quantity');
  const transactionDate = parseDate(req.body.date);
  const unitCost =
    req.body.unitCost === undefined || req.body.unitCost === '' ? null : toNonNegative(req.body.unitCost, 'Unit cost');

  let supplier = null;
  if (req.body.supplierId) {
    validateId(req.body.supplierId, 'supplier');
    if (!(await Supplier.exists({ _id: req.body.supplierId }))) throw new ApiError(400, 'Selected supplier does not exist');
    supplier = req.body.supplierId;
  }

  const product = await Product.findByIdAndUpdate(productId, { $inc: { currentStock: quantity } }, { new: true });
  if (!product) throw new ApiError(404, 'Product not found');

  const quantityAfter = product.currentStock;
  const quantityBefore = quantityAfter - quantity;

  let transaction;
  try {
    transaction = await StockTransaction.create({
      product: product._id,
      productName: product.name,
      sku: product.sku,
      type: 'IN',
      quantity,
      quantityBefore,
      quantityAfter,
      supplier,
      transactionDate,
      purchaseDetails: { unitCost, invoiceNumber: String(invoiceNumber).trim(), batchNo: String(batchNo).trim() },
      notes: String(notes).trim(),
      performedBy: req.user._id,
    });
  } catch (err) {
    // Roll back the stock change if the history record could not be saved
    await Product.updateOne({ _id: product._id }, { $inc: { currentStock: -quantity } });
    throw err;
  }

  await createNotification({
    type: 'stock_update',
    title: 'Stock received',
    message: `${quantity} ${product.unit} of ${product.name} added. New stock: ${quantityAfter}.`,
    product: product._id,
    createdBy: req.user._id,
  });

  sendResponse(res, 201, 'Stock added successfully', { transaction, product });
});

// POST /api/stock/out
// The update only succeeds when enough stock exists, so stock can never go negative.
exports.stockOut = asyncHandler(async (req, res) => {
  requireFields(req.body, ['productId', 'quantity', 'reason']);
  const { productId, reason, notes = '' } = req.body;
  validateId(productId, 'product');

  const quantity = toPositiveInt(req.body.quantity, 'Quantity');
  if (!OUT_REASONS.includes(reason)) throw new ApiError(400, `Reason must be one of: ${OUT_REASONS.join(', ')}`);
  const transactionDate = parseDate(req.body.date);

  const product = await Product.findOneAndUpdate(
    { _id: productId, currentStock: { $gte: quantity } },
    { $inc: { currentStock: -quantity } },
    { new: true }
  );

  if (!product) {
    const existing = await Product.findById(productId).select('currentStock unit');
    if (!existing) throw new ApiError(404, 'Product not found');
    throw new ApiError(400, `Insufficient stock. Only ${existing.currentStock} ${existing.unit} available.`);
  }

  const quantityAfter = product.currentStock;
  const quantityBefore = quantityAfter + quantity;

  let transaction;
  try {
    transaction = await StockTransaction.create({
      product: product._id,
      productName: product.name,
      sku: product.sku,
      type: 'OUT',
      quantity,
      quantityBefore,
      quantityAfter,
      reason,
      transactionDate,
      notes: String(notes).trim(),
      performedBy: req.user._id,
    });
  } catch (err) {
    await Product.updateOne({ _id: product._id }, { $inc: { currentStock: quantity } });
    throw err;
  }

  await createNotification({
    type: 'stock_update',
    title: 'Stock removed',
    message: `${quantity} ${product.unit} of ${product.name} removed. New stock: ${quantityAfter}.`,
    product: product._id,
    createdBy: req.user._id,
  });
  await checkStockAlert(product, req.user._id);

  sendResponse(res, 201, 'Stock removed successfully', { transaction, product });
});

// POST /api/stock/adjust (admin)
// Sets the exact quantity. Fails if the stock was changed by someone else since it was read.
exports.adjustStock = asyncHandler(async (req, res) => {
  requireFields(req.body, ['productId', 'newQuantity', 'reason']);
  const { productId, reason, notes = '' } = req.body;
  validateId(productId, 'product');

  const newQuantity = toNonNegativeInt(req.body.newQuantity, 'New quantity');
  const current = await Product.findById(productId);
  if (!current) throw new ApiError(404, 'Product not found');

  const quantityBefore = current.currentStock;
  if (quantityBefore === newQuantity) throw new ApiError(400, 'New quantity is the same as the current stock');

  const updated = await Product.findOneAndUpdate(
    { _id: productId, currentStock: quantityBefore },
    { $set: { currentStock: newQuantity } },
    { new: true }
  );
  if (!updated) throw new ApiError(409, 'Stock was changed by another user. Please refresh and try again.');

  let transaction;
  try {
    transaction = await StockTransaction.create({
      product: updated._id,
      productName: updated.name,
      sku: updated.sku,
      type: 'ADJUSTMENT',
      quantity: Math.abs(newQuantity - quantityBefore),
      quantityBefore,
      quantityAfter: newQuantity,
      reason: String(reason).trim(),
      notes: String(notes).trim(),
      performedBy: req.user._id,
    });
  } catch (err) {
    await Product.updateOne({ _id: updated._id }, { $set: { currentStock: quantityBefore } });
    throw err;
  }

  await checkStockAlert(updated, req.user._id);
  sendResponse(res, 201, 'Stock adjusted successfully', { transaction, product: updated });
});

// GET /api/stock/history - filter by type, product, category, date range
exports.getHistory = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const filter = {};

  if (['IN', 'OUT', 'ADJUSTMENT'].includes(req.query.type)) filter.type = req.query.type;

  if (req.query.productId) {
    validateId(req.query.productId, 'product');
    filter.product = req.query.productId;
  } else if (req.query.categoryId) {
    validateId(req.query.categoryId, 'category');
    const ids = await Product.find({ category: req.query.categoryId }).distinct('_id');
    filter.product = { $in: ids };
  }

  const range = buildDateRange(req.query.from, req.query.to);
  if (range) filter.transactionDate = range;

  const [items, total] = await Promise.all([
    StockTransaction.find(filter)
      .populate('performedBy', 'name')
      .populate('supplier', 'name')
      .sort({ transactionDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit),
    StockTransaction.countDocuments(filter),
  ]);

  sendResponse(res, 200, 'Stock history fetched', items, {
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});
