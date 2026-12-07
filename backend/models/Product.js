const mongoose = require('mongoose');

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Product name is required'], trim: true, maxlength: 150 },
    sku: { type: String, required: [true, 'SKU is required'], unique: true, uppercase: true, trim: true, maxlength: 50 },
    description: { type: String, trim: true, maxlength: 1000, default: '' },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: [true, 'Category is required'], index: true },
    supplier: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier', default: null },
    purchasePrice: { type: Number, required: [true, 'Purchase price is required'], min: 0 },
    sellingPrice: { type: Number, required: [true, 'Selling price is required'], min: 0 },
    currentStock: { type: Number, default: 0, min: [0, 'Stock cannot be negative'] },
    minStockLevel: { type: Number, default: 0, min: 0 },
    unit: { type: String, default: 'pcs', trim: true, maxlength: 20 },
    imageUrl: { type: String, default: '', trim: true },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

productSchema.index({ name: 1 });

productSchema.virtual('stockStatus').get(function () {
  if (this.currentStock === 0) return 'out';
  if (this.currentStock <= this.minStockLevel) return 'low';
  return 'ok';
});

productSchema.virtual('inventoryValue').get(function () {
  return this.currentStock * this.purchasePrice;
});

module.exports = mongoose.model('Product', productSchema);
