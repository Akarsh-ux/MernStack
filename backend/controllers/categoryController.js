const Category = require('../models/Category');
const Product = require('../models/Product');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendResponse } = require('../utils/apiResponse');
const { requireFields, validateId, escapeRegex } = require('../utils/validators');

// GET /api/categories - includes how many products each category has
exports.getCategories = asyncHandler(async (req, res) => {
  const categories = await Category.aggregate([
    { $lookup: { from: 'products', localField: '_id', foreignField: 'category', as: 'products' } },
    { $project: { name: 1, description: 1, createdAt: 1, productCount: { $size: '$products' } } },
    { $sort: { name: 1 } },
  ]);
  sendResponse(res, 200, 'Categories fetched', categories);
});

// GET /api/categories/:id/products
exports.getCategoryProducts = asyncHandler(async (req, res) => {
  validateId(req.params.id, 'category');
  const category = await Category.findById(req.params.id);
  if (!category) throw new ApiError(404, 'Category not found');

  const products = await Product.find({ category: category._id })
    .populate('supplier', 'name')
    .sort({ name: 1 });
  sendResponse(res, 200, 'Category products fetched', { category, products });
});

// POST /api/categories (admin)
exports.createCategory = asyncHandler(async (req, res) => {
  requireFields(req.body, ['name']);
  const name = String(req.body.name).trim();

  const exists = await Category.findOne({ name: new RegExp(`^${escapeRegex(name)}$`, 'i') });
  if (exists) throw new ApiError(409, 'A category with this name already exists');

  const category = await Category.create({ name, description: req.body.description || '' });
  sendResponse(res, 201, 'Category created successfully', category);
});

// PUT /api/categories/:id (admin)
exports.updateCategory = asyncHandler(async (req, res) => {
  validateId(req.params.id, 'category');
  const category = await Category.findById(req.params.id);
  if (!category) throw new ApiError(404, 'Category not found');

  if (req.body.name !== undefined) {
    const name = String(req.body.name).trim();
    if (!name) throw new ApiError(400, 'Category name cannot be empty');
    const clash = await Category.findOne({
      _id: { $ne: category._id },
      name: new RegExp(`^${escapeRegex(name)}$`, 'i'),
    });
    if (clash) throw new ApiError(409, 'A category with this name already exists');
    category.name = name;
  }
  if (req.body.description !== undefined) category.description = req.body.description;

  await category.save();
  sendResponse(res, 200, 'Category updated successfully', category);
});

// DELETE /api/categories/:id?reassignTo=<categoryId> (admin)
// Products must be moved to another category before the category can be deleted
exports.deleteCategory = asyncHandler(async (req, res) => {
  validateId(req.params.id, 'category');
  const category = await Category.findById(req.params.id);
  if (!category) throw new ApiError(404, 'Category not found');

  const linkedCount = await Product.countDocuments({ category: category._id });
  let movedCount = 0;

  if (linkedCount > 0) {
    const reassignTo = req.query.reassignTo || req.body?.reassignTo;
    if (!reassignTo) {
      throw new ApiError(
        400,
        `This category has ${linkedCount} product(s). Reassign them to another category before deleting.`
      );
    }
    validateId(reassignTo, 'target category');
    if (String(reassignTo) === String(category._id)) {
      throw new ApiError(400, 'Choose a different category to reassign products to');
    }
    const target = await Category.exists({ _id: reassignTo });
    if (!target) throw new ApiError(400, 'Target category does not exist');

    const result = await Product.updateMany({ category: category._id }, { category: reassignTo });
    movedCount = result.modifiedCount;
  }

  await category.deleteOne();
  sendResponse(res, 200, 'Category deleted successfully', { movedProducts: movedCount });
});
