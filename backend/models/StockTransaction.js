const mongoose = require('mongoose');

const stockTransactionSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    productName: { type: String, required: true },
    sku: { type: String, required: true },
    type: { type: String, enum: ['IN', 'OUT', 'ADJUSTMENT'], required: true, index: true },
    quantity: { type: Number, required: true, min: 1 },
    quantityBefore: { type: Number, required: true, min: 0 },
    quantityAfter: { type: Number, required: true, min: 0 },
    reason: { type: String, default: '', trim: true, maxlength: 200 },
    supplier: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier', default: null },
    purchaseDetails: {
      unitCost: { type: Number, default: null },
      invoiceNumber: { type: String, default: '', trim: true },
      batchNo: { type: String, default: '', trim: true },
    },
    transactionDate: { type: Date, default: Date.now, index: true },
    notes: { type: String, default: '', trim: true, maxlength: 500 },
    performedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('StockTransaction', stockTransactionSchema);
