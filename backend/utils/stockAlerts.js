const Notification = require('../models/Notification');

// Saves a notification without ever breaking the main request if it fails
const createNotification = async (payload) => {
  try {
    return await Notification.create(payload);
  } catch (err) {
    console.error('Notification error:', err.message);
    return null;
  }
};

// Creates a low-stock or out-of-stock alert when a product needs attention
const checkStockAlert = async (product, userId) => {
  if (product.currentStock === 0) {
    return createNotification({
      type: 'out_of_stock',
      title: 'Out of stock',
      message: `${product.name} (${product.sku}) is out of stock.`,
      product: product._id,
      createdBy: userId,
    });
  }
  if (product.currentStock <= product.minStockLevel) {
    return createNotification({
      type: 'low_stock',
      title: 'Low stock',
      message: `${product.name} has ${product.currentStock} ${product.unit} left (minimum ${product.minStockLevel}).`,
      product: product._id,
      createdBy: userId,
    });
  }
  return null;
};

module.exports = { createNotification, checkStockAlert };
