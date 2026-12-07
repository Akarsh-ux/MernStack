const express = require('express');
const router = express.Router();
const c = require('../controllers/supplierController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect);
router.get('/', c.getSuppliers);
router.get('/:id/products', c.getSupplierProducts);
router.post('/', authorize('admin'), c.createSupplier);
router.put('/:id', authorize('admin'), c.updateSupplier);
router.delete('/:id', authorize('admin'), c.deleteSupplier);

module.exports = router;
