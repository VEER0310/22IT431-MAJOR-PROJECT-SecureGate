const express = require('express');
const router = express.Router();
const { getUsers, getUser, createUser, updateUser, deleteUser, getRoles } = require('../controllers/userController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect);
router.get('/roles', getRoles);
router.route('/').get(authorize('Super Admin', 'Admin', 'HR', 'Receptionist', 'Employee'), getUsers).post(authorize('Super Admin', 'Admin'), createUser);
router.route('/:id').get(getUser).put(authorize('Super Admin', 'Admin'), updateUser).delete(authorize('Super Admin', 'Admin'), deleteUser);

module.exports = router;
