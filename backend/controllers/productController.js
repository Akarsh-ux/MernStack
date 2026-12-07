const Product = require('../models/Product');
const Category = require('../models/Category');
const Supplier = require('../models/Supplier');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendResponse } = require('../utils/apiResponse');
const { createNotification } = require('../utils/stockAlerts');
const {
  requireFields,
  validateId,
  toNonNegative,
  toNonNegativeInt,
  parsePagination,
  escapeRegex,
} = require('../utils/validators');

// Only these fields can be edited directly. Stock quantity is changed only through stock transactions.
const EDITABLE_FIELDS = ['name', 'sku', 'description', 'category', 'supplier', 'purchasePrice', 'sellingPrice', 'minStockLevel', 'unit', 'imageUrl'];
const SORT_FIELDS = { name: 'name', sku: 'sku', price: 'sellingPrice', stock: 'currentStock', created: 'createdAt' };

const pickFields = (body) => {
  const data = {};
  EDITABLE_FIELDS.forEach((key) => {
    if (body[key] !== undefined) data[key] = typeof body[key] === 'string' ? body[key].trim() : body[key];
  });
  return data;
};

const validateProductData = (data) => {
  if (data.sku !== undefined) data.sku = String(data.sku).toUpperCase();
  if (data.purchasePrice !== undefined) data.purchasePrice = toNonNegative(data.purchasePrice, 'Purchase price');
  if (data.sellingPrice !== undefined) data.sellingPrice = toNonNegative(data.sellingPrice, 'Selling price');
  if (data.minStockLevel !== undefined) data.minStockLevel = toNonNegativeInt(data.minStockLevel, 'Minimum stock level');
  if (data.category !== undefined) validateId(data.category, 'category');
  if (data.supplier === '' || data.supplier === null) {
    data.supplier = null;
  } else if (data.supplier !== undefined) {
    validateId(data.supplier, 'supplier');
  }
  return data;
};

// Makes sure the chosen category and supplier actually exist
const ensureReferences = async (data) => {
  if (data.category && !(await Category.exists({ _id: data.category }))) {
    throw new ApiError(400, 'Selected category does not exist');
  }
  if (data.supplier && !(await Supplier.exists({ _id: data.supplier }))) {
    throw new ApiError(400, 'Selected supplier does not exist');
  }
};

const ensureUniqueSku = async (sku, excludeId = null) => {
  const filter = { sku };
  if (excludeId) filter._id = { $ne: excludeId };
  if (await Product.exists(filter)) throw new ApiError(409, `SKU "${sku}" already exists`);
};

// GET /api/products - search, filter, sort and paginate
exports.getProducts = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const filter = {};

  if (req.query.search) {
    const s = escapeRegex(req.query.search.trim());
    filter.$or = [{ name: { $regex: s, $options: 'i' } }, { sku: { $regex: s, $options: 'i' } }];
  }
  if (req.query.category) {
    validateId(req.query.category, 'category');
    filter.category = req.query.category;
  }
  if (req.query.supplier) {
    validateId(req.query.supplier, 'supplier');
    filter.supplier = req.query.supplier;
  }
  if (req.query.stockStatus === 'low') {
    filter.$expr = { $and: [{ $gt: ['$currentStock', 0] }, { $lte: ['$currentStock', '$minStockLevel'] }] };
  } else if (req.query.stockStatus === 'out') {
    filter.currentStock = 0;
  }

  const sortField = SORT_FIELDS[req.query.sortBy] || 'createdAt';
  const sortDir = req.query.order === 'asc' ? 1 : -1;

  const [products, total] = await Promise.all([
    Product.find(filter)
      .populate('category', 'name')
      .populate('supplier', 'name')
      .sort({ [sortField]: sortDir })
      .skip(skip)
      .limit(limit),
    Product.countDocuments(filter),
  ]);

  sendResponse(res, 200, 'Products fetched', products, {
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});

// GET /api/products/:id
exports.getProduct = asyncHandler(async (req, res) => {
  validateId(req.params.id, 'product');
  const product = await Product.findById(req.params.id)
    .populate('category', 'name')
    .populate('supplier', 'name contactPerson phone email');
  if (!product) throw new ApiError(404, 'Product not found');
  sendResponse(res, 200, 'Product fetched', product);
});

// POST /api/products (admin) - new products start at 0 stock; add stock with Stock In
exports.createProduct = asyncHandler(async (req, res) => {
  requireFields(req.body, ['name', 'sku', 'category', 'purchasePrice', 'sellingPrice']);
  const data = validateProductData(pickFields(req.body));
  data.sku = String(data.sku).toUpperCase();

  await ensureUniqueSku(data.sku);
  await ensureReferences(data);

  const product = await Product.create({ ...data, currentStock: 0 });
  await createNotification({
    type: 'product_created',
    title: 'Product created',
    message: `${product.name} (${product.sku}) was added to inventory.`,
    product: product._id,
    createdBy: req.user._id,
  });

  sendResponse(res, 201, 'Product created successfully', product);
});

// PUT /api/products/:id (admin)
exports.updateProduct = asyncHandler(async (req, res) => {
  validateId(req.params.id, 'product');
  const data = validateProductData(pickFields(req.body));

  if (data.name !== undefined && !data.name) throw new ApiError(400, 'Product name cannot be empty');
  if (data.sku) await ensureUniqueSku(data.sku, req.params.id);
  await ensureReferences(data);

  const product = await Product.findByIdAndUpdate(req.params.id, data, { new: true, runValidators: true })
    .populate('category', 'name')
    .populate('supplier', 'name');
  if (!product) throw new ApiError(404, 'Product not found');
  sendResponse(res, 200, 'Product updated successfully', product);
});

// DELETE /api/products/:id (admin). Past stock records keep the product name and SKU.
exports.deleteProduct = asyncHandler(async (req, res) => {
  validateId(req.params.id, 'product');
  const product = await Product.findByIdAndDelete(req.params.id);
  if (!product) throw new ApiError(404, 'Product not found');

  await createNotification({
    type: 'product_deleted',
    title: 'Product deleted',
    message: `${product.name} (${product.sku}) was removed from inventory.`,
    createdBy: req.user._id,
  });

  sendResponse(res, 200, 'Product deleted successfully');
});
