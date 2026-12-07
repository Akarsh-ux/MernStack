const Notification = require('../models/Notification');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendResponse } = require('../utils/apiResponse');
const { validateId, parsePagination } = require('../utils/validators');

// GET /api/notifications?unread=true&page=1&limit=20
exports.getNotifications = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const userId = req.user._id;
  const filter = req.query.unread === 'true' ? { readBy: { $ne: userId } } : {};

  const [items, total, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Notification.countDocuments(filter),
    Notification.countDocuments({ readBy: { $ne: userId } }),
  ]);

  const notifications = items.map((n) => ({
    ...n,
    isRead: n.readBy.some((id) => String(id) === String(userId)),
  }));

  sendResponse(res, 200, 'Notifications fetched', notifications, {
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    unreadCount,
  });
});

// PATCH /api/notifications/:id/read
exports.markRead = asyncHandler(async (req, res) => {
  validateId(req.params.id, 'notification');
  const result = await Notification.updateOne({ _id: req.params.id }, { $addToSet: { readBy: req.user._id } });
  if (!result.matchedCount) throw new ApiError(404, 'Notification not found');
  sendResponse(res, 200, 'Notification marked as read');
});

// PATCH /api/notifications/read-all
exports.markAllRead = asyncHandler(async (req, res) => {
  await Notification.updateMany({ readBy: { $ne: req.user._id } }, { $addToSet: { readBy: req.user._id } });
  sendResponse(res, 200, 'All notifications marked as read');
});
