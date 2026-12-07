const express = require('express');
const router = express.Router();
const c = require('../controllers/dashboardController');
const { protect } = require('../middleware/auth');

router.use(protect);
router.get('/stats', c.getStats);
router.get('/charts', c.getCharts);

module.exports = router;
