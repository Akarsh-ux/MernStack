const express = require('express');
const router = express.Router();
const c = require('../controllers/reportController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect, authorize('admin'));
router.get('/:type', c.generateReport);

module.exports = router;
