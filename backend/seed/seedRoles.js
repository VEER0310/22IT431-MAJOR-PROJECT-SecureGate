// Seed script: Creates default roles and Super Admin user
// Run this once: node seed/seedRoles.js
// Inspired by enterprise access control systems

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
require('dotenv').config();

const Role = require('../models/Role');
const User = require('../models/User');

const defaultRoles = [
    {
        name: 'Super Admin',
        permissions: [
            'manage_users', 'manage_roles', 'manage_employees', 'manage_visitors',
            'manage_visits', 'manage_zones', 'manage_policies', 'manage_shifts',
            'manage_holidays', 'manage_devices', 'view_audit_logs', 'view_reports',
            'manage_attendance', 'manage_notifications', 'manage_blacklist',
            'approve_visitors', 'view_dashboard', 'manage_system'
        ]
    },
    {
        name: 'Admin',
        permissions: [
            'manage_users', 'manage_employees', 'manage_visitors', 'manage_visits',
            'manage_zones', 'manage_policies', 'manage_shifts', 'manage_holidays',
            'manage_devices', 'view_audit_logs', 'view_reports', 'manage_attendance',
            'manage_notifications', 'manage_blacklist', 'approve_visitors', 'view_dashboard'
        ]
    },
    {
        name: 'HR',
        permissions: [
            'manage_employees', 'manage_shifts', 'manage_holidays', 'manage_attendance',
            'view_reports', 'view_dashboard', 'manage_notifications'
        ]
    },
    {
        name: 'Security',
        permissions: [
            'manage_visitors', 'manage_visits', 'manage_zones', 'manage_devices',
            'view_audit_logs', 'view_reports', 'manage_blacklist', 'view_dashboard',
            'manage_notifications'
        ]
    },
    {
        name: 'Receptionist',
        permissions: [
            'manage_visitors', 'manage_visits', 'approve_visitors', 'view_dashboard',
            'manage_notifications'
        ]
    },
    {
        name: 'Employee',
        permissions: [
            'view_dashboard', 'manage_notifications'
        ]
    },
    {
        name: 'Visitor Host',
        permissions: [
            'manage_visitors', 'manage_visits', 'approve_visitors', 'view_dashboard',
            'manage_notifications'
        ]
    },
    {
        name: 'Visitor',
        permissions: [
            'visitor_self_service', 'request_visit', 'view_own_visits',
            'self_checkin', 'self_checkout', 'view_own_badge',
            'manage_notifications'
        ]
    }
];

const seedDatabase = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/enterprise_access_v2');
        console.log('Connected to MongoDB for seeding...');

        // Create roles
        for (const roleData of defaultRoles) {
            const existingRole = await Role.findOne({ name: roleData.name });
            if (!existingRole) {
                await Role.create(roleData);
                console.log(`Created role: ${roleData.name}`);
            } else {
                // Update permissions if role exists
                existingRole.permissions = roleData.permissions;
                await existingRole.save();
                console.log(`Updated role: ${roleData.name}`);
            }
        }

        // Create Super Admin user
        const superAdminRole = await Role.findOne({ name: 'Super Admin' });
        const existingAdmin = await User.findOne({ email: 'admin@securegate.com' });

        if (!existingAdmin) {
            const salt = await bcrypt.genSalt(12);
            const passwordHash = await bcrypt.hash('Admin@1234', salt);

            await User.create({
                name: 'Super Admin',
                email: 'admin@securegate.com',
                passwordHash,
                role: superAdminRole._id,
                isActive: true
            });
            console.log('Created Super Admin user: admin@securegate.com / Admin@1234');
        } else {
            console.log('Super Admin user already exists');
        }

        console.log('\\nSeeding completed successfully!');
        console.log('Default Super Admin login:');
        console.log('  Email: admin@securegate.com');
        console.log('  Password: Admin@1234');

        process.exit(0);
    } catch (error) {
        console.error('Seeding failed:', error.message);
        process.exit(1);
    }
};

seedDatabase();
