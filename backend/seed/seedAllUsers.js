// seedAllUsers.js — Creates one login account per role for demo purposes
// Run: node seed/seedAllUsers.js

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
require('dotenv').config();

const Role = require('../models/Role');
const User = require('../models/User');
const Employee = require('../models/Employee');
const Visitor = require('../models/Visitor');
const Shift = require('../models/Shift');
const AccessZone = require('../models/AccessZone');

const accounts = [
    { name: 'Super Admin', email: 'admin@securegate.com', password: 'Admin@1234', roleName: 'Super Admin' },
    { name: 'Admin User', email: 'admin2@securegate.com', password: 'Admin@1234', roleName: 'Admin' },
    { name: 'HR Manager', email: 'hr@securegate.com', password: 'HR@1234', roleName: 'HR' },
    { name: 'Security Officer', email: 'security@securegate.com', password: 'Security@1234', roleName: 'Security' },
    { name: 'Receptionist', email: 'reception@securegate.com', password: 'Reception@1234', roleName: 'Receptionist' },
    { name: 'Employee User', email: 'employee@securegate.com', password: 'Employee@1234', roleName: 'Employee' },
    { name: 'Visitor Host', email: 'host@securegate.com', password: 'Host@1234', roleName: 'Visitor Host' },
    { name: 'Demo Visitor', email: 'visitor@securegate.com', password: 'Visitor@1234', roleName: 'Visitor' },
];

const empDetails = {
    'Admin': { dept: 'IT', desig: 'System Administrator', empId: 'EMP-ADMIN-001' },
    'HR': { dept: 'HR', desig: 'HR Manager', empId: 'EMP-HR-001' },
    'Security': { dept: 'Security', desig: 'Security Officer', empId: 'EMP-SEC-001' },
    'Receptionist': { dept: 'Operations', desig: 'Front Desk Executive', empId: 'EMP-REC-001' },
    'Employee': { dept: 'R&D', desig: 'Software Engineer', empId: 'EMP-DEV-001' },
    'Visitor Host': { dept: 'Operations', desig: 'Guest Relations Executive', empId: 'EMP-HOST-001' },
};

async function main() {
    console.log('╔══════════════════════════════════════════════════╗');
    console.log('║   SecureGate — Demo User Seeder                 ║');
    console.log('╚══════════════════════════════════════════════════╝\n');

    try {
        await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/enterprise_access_v2');
        console.log('✅ Connected to MongoDB\n');

        const roles = await Role.find();
        if (roles.length === 0) { console.error('❌ No roles found! Run seedRoles.js first.'); process.exit(1); }
        const roleMap = {};
        roles.forEach(r => { roleMap[r.name] = r._id; });

        const shifts = await Shift.find();
        const zones = await AccessZone.find();
        const defaultShift = shifts[0] || null;
        const allZoneIds = zones.map(z => z._id);

        const created = [];
        const skipped = [];

        for (const acc of accounts) {
            const exists = await User.findOne({ email: acc.email });
            if (exists) {
                skipped.push(acc.email);
                // Ensure employee record for non-Super Admin, non-Visitor
                if (acc.roleName !== 'Super Admin' && acc.roleName !== 'Visitor' && empDetails[acc.roleName]) {
                    const empExists = await Employee.findOne({ userId: exists._id });
                    if (!empExists) {
                        const d = empDetails[acc.roleName];
                        await Employee.create({
                            userId: exists._id, employeeId: d.empId,
                            department: d.dept, designation: d.desig,
                            shift: defaultShift?._id, accessZones: allZoneIds,
                            phone: `+91 98000${String(Math.floor(Math.random() * 100000)).padStart(5, '0')}`,
                            address: 'Mumbai, India'
                        });
                        console.log(`  📋 Created employee record for existing user: ${acc.email}`);
                    }
                }
                // Ensure visitor record for Visitor role
                if (acc.roleName === 'Visitor') {
                    const visitorExists = await Visitor.findOne({ email: acc.email });
                    if (!visitorExists) {
                        await Visitor.create({
                            name: acc.name, phone: '+91 9999900000', email: acc.email,
                            company: 'Self-Registered Visitor', idType: 'Aadhar', idNumber: '0000-0000-0000',
                            linkedUserId: exists._id
                        });
                        console.log(`  📋 Created visitor record for existing user: ${acc.email}`);
                    }
                }
                continue;
            }

            if (!roleMap[acc.roleName]) {
                console.log(`  ⚠️  Role ${acc.roleName} not found — skipping ${acc.email}`);
                skipped.push(acc.email);
                continue;
            }

            const salt = await bcrypt.genSalt(12);
            const hash = await bcrypt.hash(acc.password, salt);

            const user = await User.create({
                name: acc.name, email: acc.email,
                passwordHash: hash, role: roleMap[acc.roleName], isActive: true
            });

            // Create employee record for applicable roles
            if (acc.roleName !== 'Super Admin' && acc.roleName !== 'Visitor' && empDetails[acc.roleName]) {
                const d = empDetails[acc.roleName];
                await Employee.create({
                    userId: user._id, employeeId: d.empId,
                    department: d.dept, designation: d.desig,
                    shift: defaultShift?._id, accessZones: allZoneIds,
                    phone: `+91 98000${String(Math.floor(Math.random() * 100000)).padStart(5, '0')}`,
                    address: 'Mumbai, India'
                });
            }

            // Create visitor record for Visitor role
            if (acc.roleName === 'Visitor') {
                await Visitor.create({
                    name: acc.name, phone: '+91 9999900000', email: acc.email,
                    company: 'Self-Registered Visitor', idType: 'Aadhar', idNumber: '0000-0000-0000',
                    linkedUserId: user._id
                });
            }

            created.push(acc.email);
        }

        console.log('\n╔══════════════════════════════════════════════════════════════════╗');
        console.log('║                        DEMO CREDENTIALS                         ║');
        console.log('╠══════════════════════════════════════════════════════════════════╣');
        for (const acc of accounts) {
            const status = skipped.includes(acc.email) ? '(exists)' : '✅ NEW';
            console.log(`║  ${acc.roleName.padEnd(15)} ${acc.email.padEnd(30)} ${acc.password.padEnd(16)} ${status}`);
        }
        console.log('╠══════════════════════════════════════════════════════════════════╣');
        console.log(`║  Created: ${created.length}  |  Skipped: ${skipped.length}`);
        console.log('╚══════════════════════════════════════════════════════════════════╝\n');

    } catch (error) {
        console.error('❌ Error:', error.message);
    }

    process.exit(0);
}

main();
