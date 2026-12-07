// Consistent success response shape: { success, message, data, ...extra }
const sendResponse = (res, statusCode, message, data = null, extra = {}) => {
  return res.status(statusCode).json({ success: true, message, data, ...extra });
};

module.exports = { sendResponse };
