const Employee = require('../models/Employee');
const User = require('../models/User');
const { createAuditLog } = require('../utils/auditLogger');
const { getScopeFilter } = require('../utils/scopeFilter');

// @desc    Get all employees
// @route   GET /api/employees
const getEmployees = async (req, res, next) => {
    try {
        const { department, search, page = 1, limit = 20 } = req.query;
        const filter = {};
        if (department) filter.department = department;
        if (search) {
            filter.$or = [
                { employeeId: { $regex: search, $options: 'i' } },
                { department: { $regex: search, $options: 'i' } },
                { designation: { $regex: search, $options: 'i' } }
            ];
        }

        const scopeFilter = getScopeFilter(req.user, 'employees');
        Object.assign(filter, scopeFilter);

        const total = await Employee.countDocuments(filter);
        const employees = await Employee.find(filter)
            .populate({ path: 'userId', populate: { path: 'role' }, select: '-passwordHash -refreshTokens' })
            .populate('shift')
            .populate('accessZones')
            .skip((page - 1) * limit)
            .limit(parseInt(limit))
            .sort({ createdAt: -1 });

        res.json({ employees, pagination: { total, page: parseInt(page), pages: Math.ceil(total / limit) } });
    } catch (error) {
        next(error);
    }
};

// @desc    Get single employee
// @route   GET /api/employees/:id
const getEmployee = async (req, res, next) => {
    try {
        const employee = await Employee.findById(req.params.id)
            .populate({ path: 'userId', populate: { path: 'role' }, select: '-passwordHash -refreshTokens' })
            .populate('shift')
            .populate('accessZones');
        if (!employee) return res.status(404).json({ message: 'Employee not found' });
        res.json(employee);
    } catch (error) {
        next(error);
    }
};

// @desc    Get employee by user ID
// @route   GET /api/employees/user/:userId
const getEmployeeByUserId = async (req, res, next) => {
    try {
        const employee = await Employee.findOne({ userId: req.params.userId })
            .populate({ path: 'userId', populate: { path: 'role' }, select: '-passwordHash -refreshTokens' })
            .populate('shift')
            .populate('accessZones');
        if (!employee) return res.status(404).json({ message: 'Employee not found' });
        res.json(employee);
    } catch (error) {
        next(error);
    }
};

// @desc    Create employee
// @route   POST /api/employees
const createEmployee = async (req, res, next) => {
    try {
        const { userId, employeeId, department, designation, shift, accessZones, phone, address } = req.body;
        if (!userId || !employeeId || !department || !designation) {
            return res.status(400).json({ message: 'userId, employeeId, department, and designation are required' });
        }

        const existingEmp = await Employee.findOne({ $or: [{ userId }, { employeeId }] });
        if (existingEmp) return res.status(400).json({ message: 'Employee record already exists' });

        const userExists = await User.findById(userId);
        if (!userExists) return res.status(404).json({ message: 'User not found' });

        const employee = await Employee.create({ userId, employeeId, department, designation, shift, accessZones, phone, address });
        const populated = await Employee.findById(employee._id)
            .populate({ path: 'userId', populate: { path: 'role' }, select: '-passwordHash -refreshTokens' })
            .populate('shift').populate('accessZones');

        await createAuditLog({
            actor: req.user._id, actorName: req.user.name,
            action: 'create_employee', target: 'Employee', targetId: employee._id,
            details: { employeeId, department }, ip: req.ip
        });

        res.status(201).json(populated);
    } catch (error) {
        next(error);
    }
};

// @desc    Update employee
// @route   PUT /api/employees/:id
const updateEmployee = async (req, res, next) => {
    try {
        const employee = await Employee.findById(req.params.id);
        if (!employee) return res.status(404).json({ message: 'Employee not found' });

        const { department, designation, shift, accessZones, phone, address } = req.body;
        if (department) employee.department = department;
        if (designation) employee.designation = designation;
        if (shift) employee.shift = shift;
        if (accessZones) employee.accessZones = accessZones;
        if (phone) employee.phone = phone;
        if (address !== undefined) employee.address = address;

        await employee.save();
        const populated = await Employee.findById(employee._id)
            .populate({ path: 'userId', populate: { path: 'role' }, select: '-passwordHash -refreshTokens' })
            .populate('shift').populate('accessZones');

        await createAuditLog({
            actor: req.user._id, actorName: req.user.name,
            action: 'update_employee', target: 'Employee', targetId: employee._id,
            details: { updatedFields: Object.keys(req.body) }, ip: req.ip
        });

        res.json(populated);
    } catch (error) {
        next(error);
    }
};

// @desc    Delete employee
// @route   DELETE /api/employees/:id
const deleteEmployee = async (req, res, next) => {
    try {
        const employee = await Employee.findById(req.params.id);
        if (!employee) return res.status(404).json({ message: 'Employee not found' });

        await Employee.findByIdAndDelete(req.params.id);

        await createAuditLog({
            actor: req.user._id, actorName: req.user.name,
            action: 'delete_employee', target: 'Employee', targetId: employee._id,
            details: { employeeId: employee.employeeId }, ip: req.ip
        });

        res.json({ message: 'Employee deleted successfully' });
    } catch (error) {
        next(error);
    }
};

module.exports = { getEmployees, getEmployee, getEmployeeByUserId, createEmployee, updateEmployee, deleteEmployee };
