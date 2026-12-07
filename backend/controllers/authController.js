const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const generateToken = require('../utils/generateToken');
const { sendResponse } = require('../utils/apiResponse');
const { requireFields, isEmail } = require('../utils/validators');

// POST /api/auth/register - the first account created becomes Admin, others are Staff
exports.register = asyncHandler(async (req, res) => {
  requireFields(req.body, ['name', 'email', 'password']);
  const { name, email, password } = req.body;

  if (!isEmail(email)) throw new ApiError(400, 'Please provide a valid email address');
  if (String(password).length < 6) throw new ApiError(400, 'Password must be at least 6 characters');

  const exists = await User.findOne({ email: String(email).toLowerCase() });
  if (exists) throw new ApiError(409, 'An account with this email already exists');

  const isFirstUser = (await User.countDocuments()) === 0;
  const user = await User.create({
    name,
    email,
    password,
    role: isFirstUser ? 'admin' : 'staff',
  });

  sendResponse(res, 201, isFirstUser ? 'Admin account created successfully' : 'Registration successful', {
    user: user.toSafeJSON(),
    token: generateToken(user._id),
  });
});

// POST /api/auth/login
exports.login = asyncHandler(async (req, res) => {
  requireFields(req.body, ['email', 'password']);
  const { email, password } = req.body;

  const user = await User.findOne({ email: String(email).toLowerCase() }).select('+password');
  if (!user || !(await user.comparePassword(password))) {
    throw new ApiError(401, 'Invalid email or password');
  }
  if (!user.isActive) throw new ApiError(403, 'Your account has been disabled. Contact an admin.');

  sendResponse(res, 200, 'Login successful', {
    user: user.toSafeJSON(),
    token: generateToken(user._id),
  });
});

// POST /api/auth/logout - token is removed on the client; endpoint confirms the action
exports.logout = asyncHandler(async (req, res) => {
  sendResponse(res, 200, 'Logged out successfully');
});

// GET /api/auth/me
exports.me = asyncHandler(async (req, res) => {
  sendResponse(res, 200, 'Current user fetched', { user: req.user });
});

// PUT /api/auth/change-password
exports.changePassword = asyncHandler(async (req, res) => {
  requireFields(req.body, ['currentPassword', 'newPassword']);
  const { currentPassword, newPassword } = req.body;

  if (String(newPassword).length < 6) throw new ApiError(400, 'New password must be at least 6 characters');

  const user = await User.findById(req.user._id).select('+password');
  if (!(await user.comparePassword(currentPassword))) {
    // 400 (not 401) so the frontend does not treat it as an expired session
    throw new ApiError(400, 'Current password is incorrect');
  }

  user.password = newPassword;
  await user.save();
  sendResponse(res, 200, 'Password changed successfully');
});
