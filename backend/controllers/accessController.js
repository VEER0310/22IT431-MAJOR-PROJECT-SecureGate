const AccessZone = require('../models/AccessZone');
const AccessPolicy = require('../models/AccessPolicy');
const { createAuditLog } = require('../utils/auditLogger');

// ========== ACCESS ZONES ==========

// @desc    Get all zones
// @route   GET /api/access/zones
const getZones = async (req, res, next) => {
    try {
        const zones = await AccessZone.find().populate('allowedRoles').populate('allowedShifts').sort({ name: 1 });
        res.json(zones);
    } catch (error) {
        next(error);
    }
};

// @desc    Get single zone
// @route   GET /api/access/zones/:id
const getZone = async (req, res, next) => {
    try {
        const zone = await AccessZone.findById(req.params.id).populate('allowedRoles').populate('allowedShifts');
        if (!zone) return res.status(404).json({ message: 'Zone not found' });
        res.json(zone);
    } catch (error) {
        next(error);
    }
};

// @desc    Create zone
// @route   POST /api/access/zones
const createZone = async (req, res, next) => {
    try {
        const { name, description, allowedRoles, allowedShifts, timeRestrictions, maxCapacity } = req.body;
        if (!name) return res.status(400).json({ message: 'Zone name is required' });

        const zone = await AccessZone.create({ name, description, allowedRoles, allowedShifts, timeRestrictions, maxCapacity });
        const populated = await AccessZone.findById(zone._id).populate('allowedRoles').populate('allowedShifts');

        await createAuditLog({
            actor: req.user._id, actorName: req.user.name,
            action: 'create_zone', target: 'AccessZone', targetId: zone._id,
            details: { name }, ip: req.ip
        });

        res.status(201).json(populated);
    } catch (error) {
        next(error);
    }
};

// @desc    Update zone
// @route   PUT /api/access/zones/:id
const updateZone = async (req, res, next) => {
    try {
        const zone = await AccessZone.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true })
            .populate('allowedRoles').populate('allowedShifts');
        if (!zone) return res.status(404).json({ message: 'Zone not found' });

        await createAuditLog({
            actor: req.user._id, actorName: req.user.name,
            action: 'update_zone', target: 'AccessZone', targetId: zone._id,
            details: { updatedFields: Object.keys(req.body) }, ip: req.ip
        });

        res.json(zone);
    } catch (error) {
        next(error);
    }
};

// @desc    Delete zone
// @route   DELETE /api/access/zones/:id
const deleteZone = async (req, res, next) => {
    try {
        const zone = await AccessZone.findByIdAndDelete(req.params.id);
        if (!zone) return res.status(404).json({ message: 'Zone not found' });

        await createAuditLog({
            actor: req.user._id, actorName: req.user.name,
            action: 'delete_zone', target: 'AccessZone', targetId: zone._id,
            details: { name: zone.name }, ip: req.ip
        });

        res.json({ message: 'Zone deleted successfully' });
    } catch (error) {
        next(error);
    }
};

// ========== ACCESS POLICIES ==========

// @desc    Get all policies
// @route   GET /api/access/policies
const getPolicies = async (req, res, next) => {
    try {
        const policies = await AccessPolicy.find().populate('zone').populate('roles').sort({ name: 1 });
        res.json(policies);
    } catch (error) {
        next(error);
    }
};

// @desc    Create policy
// @route   POST /api/access/policies
const createPolicy = async (req, res, next) => {
    try {
        const { name, zone, roles, timeFrom, timeTo, daysAllowed, description } = req.body;
        if (!name || !zone || !timeFrom || !timeTo) {
            return res.status(400).json({ message: 'Name, zone, timeFrom, and timeTo are required' });
        }

        const policy = await AccessPolicy.create({ name, zone, roles, timeFrom, timeTo, daysAllowed, description });
        const populated = await AccessPolicy.findById(policy._id).populate('zone').populate('roles');

        await createAuditLog({
            actor: req.user._id, actorName: req.user.name,
            action: 'create_policy', target: 'AccessPolicy', targetId: policy._id,
            details: { name }, ip: req.ip
        });

        res.status(201).json(populated);
    } catch (error) {
        next(error);
    }
};

// @desc    Update policy
// @route   PUT /api/access/policies/:id
const updatePolicy = async (req, res, next) => {
    try {
        const policy = await AccessPolicy.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true })
            .populate('zone').populate('roles');
        if (!policy) return res.status(404).json({ message: 'Policy not found' });

        await createAuditLog({
            actor: req.user._id, actorName: req.user.name,
            action: 'update_policy', target: 'AccessPolicy', targetId: policy._id,
            details: { updatedFields: Object.keys(req.body) }, ip: req.ip
        });

        res.json(policy);
    } catch (error) {
        next(error);
    }
};

// @desc    Delete policy
// @route   DELETE /api/access/policies/:id
const deletePolicy = async (req, res, next) => {
    try {
        const policy = await AccessPolicy.findByIdAndDelete(req.params.id);
        if (!policy) return res.status(404).json({ message: 'Policy not found' });

        await createAuditLog({
            actor: req.user._id, actorName: req.user.name,
            action: 'delete_policy', target: 'AccessPolicy', targetId: policy._id,
            details: { name: policy.name }, ip: req.ip
        });

        res.json({ message: 'Policy deleted successfully' });
    } catch (error) {
        next(error);
    }
};

module.exports = { getZones, getZone, createZone, updateZone, deleteZone, getPolicies, createPolicy, updatePolicy, deletePolicy };
