const express = require('express');
const router = express.Router();
const c = require('../controllers/stockController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect);
router.post('/in', c.stockIn);
router.post('/out', c.stockOut);
router.post('/adjust', authorize('admin'), c.adjustStock);
router.get('/history', c.getHistory);

module.exports = router;
