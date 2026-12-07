// Returns 'out', 'low' or 'ok' for a plain product object (works with lean queries too)
const getStockStatus = (product) => {
  if (product.currentStock === 0) return 'out';
  if (product.currentStock <= product.minStockLevel) return 'low';
  return 'ok';
};

module.exports = { getStockStatus };
