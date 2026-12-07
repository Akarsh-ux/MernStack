const Supplier = require('../models/Supplier');
const Product = require('../models/Product');
const StockTransaction = require('../models/StockTransaction');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendResponse } = require('../utils/apiResponse');
const { requireFields, validateId, isEmail, escapeRegex } = require('../utils/validators');

const SUPPLIER_FIELDS = ['name', 'contactPerson', 'phone', 'email', 'address', 'companyDetails'];

const pickSupplierFields = (body) => {
  const data = {};
  SUPPLIER_FIELDS.forEach((key) => {
    if (body[key] !== undefined) data[key] = String(body[key]).trim();
  });
  if (data.email && !isEmail(data.email)) throw new ApiError(400, 'Please provide a valid supplier email');
  return data;
};

// GET /api/suppliers - with product count per supplier
exports.getSuppliers = asyncHandler(async (req, res) => {
  const match = {};
  if (req.query.search) {
    const s = escapeRegex(req.query.search.trim());
    match.$or = [{ name: { $regex: s, $options: 'i' } }, { contactPerson: { $regex: s, $options: 'i' } }];
  }

  const suppliers = await Supplier.aggregate([
    { $match: match },
    { $lookup: { from: 'products', localField: '_id', foreignField: 'supplier', as: 'products' } },
    { $project: { name: 1, contactPerson: 1, phone: 1, email: 1, address: 1, companyDetails: 1, productCount: { $size: '$products' } } },
    { $sort: { name: 1 } },
  ]);
  sendResponse(res, 200, 'Suppliers fetched', suppliers);
});

// GET /api/suppliers/:id/products
exports.getSupplierProducts = asyncHandler(async (req, res) => {
  validateId(req.params.id, 'supplier');
  const supplier = await Supplier.findById(req.params.id);
  if (!supplier) throw new ApiError(404, 'Supplier not found');

  const products = await Product.find({ supplier: supplier._id })
    .populate('category', 'name')
    .sort({ name: 1 });
  sendResponse(res, 200, 'Supplier products fetched', { supplier, products });
});

// POST /api/suppliers (admin)
exports.createSupplier = asyncHandler(async (req, res) => {
  requireFields(req.body, ['name']);
  const supplier = await Supplier.create(pickSupplierFields(req.body));
  sendResponse(res, 201, 'Supplier created successfully', supplier);
});

// PUT /api/suppliers/:id (admin)
exports.updateSupplier = asyncHandler(async (req, res) => {
  validateId(req.params.id, 'supplier');
  const data = pickSupplierFields(req.body);
  if (data.name !== undefined && !data.name) throw new ApiError(400, 'Supplier name cannot be empty');

  const supplier = await Supplier.findByIdAndUpdate(req.params.id, data, { new: true, runValidators: true });
  if (!supplier) throw new ApiError(404, 'Supplier not found');
  sendResponse(res, 200, 'Supplier updated successfully', supplier);
});

// DELETE /api/suppliers/:id (admin) - blocked while the supplier is linked to products or stock records
exports.deleteSupplier = asyncHandler(async (req, res) => {
  validateId(req.params.id, 'supplier');
  const supplier = await Supplier.findById(req.params.id);
  if (!supplier) throw new ApiError(404, 'Supplier not found');

  const [productCount, transactionCount] = await Promise.all([
    Product.countDocuments({ supplier: supplier._id }),
    StockTransaction.countDocuments({ supplier: supplier._id }),
  ]);
  if (productCount > 0 || transactionCount > 0) {
    throw new ApiError(
      400,
      `This supplier is linked to ${productCount} product(s) and ${transactionCount} stock record(s). Remove or reassign them before deleting.`
    );
  }

  await supplier.deleteOne();
  sendResponse(res, 200, 'Supplier deleted successfully');
});
