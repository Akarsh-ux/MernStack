const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendResponse } = require('../utils/apiResponse');
const { validateId, parsePagination, escapeRegex } = require('../utils/validators');

// GET /api/users (admin)
exports.getUsers = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const filter = {};
  if (req.query.search) {
    const s = escapeRegex(req.query.search.trim());
    filter.$or = [{ name: { $regex: s, $options: 'i' } }, { email: { $regex: s, $options: 'i' } }];
  }

  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);

  sendResponse(res, 200, 'Users fetched', users, {
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});

// PUT /api/users/:id (admin) - change name, role or active status
exports.updateUser = asyncHandler(async (req, res) => {
  validateId(req.params.id, 'user');
  const user = await User.findById(req.params.id);
  if (!user) throw new ApiError(404, 'User not found');

  const isSelf = String(user._id) === String(req.user._id);
  const { name, role, isActive } = req.body;

  if (isSelf && role && role !== user.role) throw new ApiError(400, 'You cannot change your own role');
  if (isSelf && isActive === false) throw new ApiError(400, 'You cannot disable your own account');

  if (name !== undefined) {
    if (!String(name).trim()) throw new ApiError(400, 'Name cannot be empty');
    user.name = String(name).trim();
  }
  if (role !== undefined) {
    if (!['admin', 'staff'].includes(role)) throw new ApiError(400, 'Role must be admin or staff');
    user.role = role;
  }
  if (isActive !== undefined) user.isActive = Boolean(isActive);

  await user.save();
  sendResponse(res, 200, 'User updated successfully', user);
});

// DELETE /api/users/:id (admin)
exports.deleteUser = asyncHandler(async (req, res) => {
  validateId(req.params.id, 'user');
  if (String(req.params.id) === String(req.user._id)) {
    throw new ApiError(400, 'You cannot delete your own account');
  }
  const user = await User.findByIdAndDelete(req.params.id);
  if (!user) throw new ApiError(404, 'User not found');
  sendResponse(res, 200, 'User deleted successfully');
});
