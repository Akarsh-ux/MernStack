const express = require('express');
const router = express.Router();
const c = require('../controllers/productController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect);
router.get('/', c.getProducts);
router.get('/:id', c.getProduct);
router.post('/', authorize('admin'), c.createProduct);
router.put('/:id', authorize('admin'), c.updateProduct);
router.delete('/:id', authorize('admin'), c.deleteProduct);

module.exports = router;
