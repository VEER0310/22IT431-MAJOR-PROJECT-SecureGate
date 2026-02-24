const express = require('express');
const router = express.Router();
const { getEmployees, getEmployee, getEmployeeByUserId, createEmployee, updateEmployee, deleteEmployee } = require('../controllers/employeeController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect);
router.route('/').get(getEmployees).post(authorize('Super Admin', 'Admin', 'HR'), createEmployee);
router.get('/user/:userId', getEmployeeByUserId);
router.route('/:id').get(getEmployee).put(authorize('Super Admin', 'Admin', 'HR'), updateEmployee).delete(authorize('Super Admin', 'Admin'), deleteEmployee);

module.exports = router;
