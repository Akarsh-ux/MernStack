const express = require('express');
const router = express.Router();
const c = require('../controllers/userController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect, authorize('admin'));
router.get('/', c.getUsers);
router.put('/:id', c.updateUser);
router.delete('/:id', c.deleteUser);

module.exports = router;
