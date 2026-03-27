// seedSampleData.js — Inserts realistic sample data across all collections
// Run: node seed/seedSampleData.js
// CommonJS — Inspired by enterprise access control systems

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
require('dotenv').config();

const Role = require('../models/Role');
const User = require('../models/User');
const Employee = require('../models/Employee');
const Shift = require('../models/Shift');
const AccessZone = require('../models/AccessZone');
const AccessPolicy = require('../models/AccessPolicy');
const Visitor = require('../models/Visitor');
const Visit = require('../models/Visit');
const AttendanceLog = require('../models/AttendanceLog');
const DeviceEvent = require('../models/DeviceEvent');
const Holiday = require('../models/Holiday');
const Notification = require('../models/Notification');
const AuditLog = require('../models/AuditLog');
const CafeteriaMenu = require('../models/CafeteriaMenu');
const CafeteriaBooking = require('../models/CafeteriaBooking');

// ───────────── Helpers ─────────────

const now = new Date();
const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

const daysAgo = (n) => {
    const d = new Date(today);
    d.setDate(d.getDate() - n);
    return d;
};

const hoursOnDate = (date, h, m = 0) => {
    const d = new Date(date);
    d.setHours(h, m, 0, 0);
    return d;
};

const randomOTP = () => Math.floor(100000 + Math.random() * 900000).toString();
const randomQR = (id) => `SECUREGATE-QR-${id}-${Date.now() + Math.floor(Math.random() * 10000)}`;
const randomIP = () => `192.168.${Math.floor(Math.random() * 10) + 1}.${Math.floor(Math.random() * 250) + 1}`;

const summary = {};
const errors = [];
const skipped = {};

const track = (collection, count) => { summary[collection] = (summary[collection] || 0) + count; };
const trackSkip = (collection, reason) => { skipped[collection] = reason; };

// ───────────── SEED FUNCTIONS ─────────────

async function seedShifts() {
    const existing = await Shift.countDocuments();
    if (existing > 0) { trackSkip('Shift', `${existing} shifts already exist`); return; }

    const shifts = await Shift.insertMany([
        { name: 'Morning Shift', type: 'fixed', startTime: '09:00', endTime: '18:00', gracePeriod: 15, breakDuration: 60, weeklyOffs: [0, 6], isActive: true },
        { name: 'Evening Shift', type: 'fixed', startTime: '14:00', endTime: '23:00', gracePeriod: 10, breakDuration: 45, weeklyOffs: [0], isActive: true },
        { name: 'Night Shift', type: 'fixed', startTime: '23:00', endTime: '08:00', gracePeriod: 15, breakDuration: 60, weeklyOffs: [], isActive: true },
        { name: 'Flexible Shift', type: 'flexible', startTime: '10:00', endTime: '19:00', gracePeriod: 30, breakDuration: 60, weeklyOffs: [0, 6], isActive: true },
        { name: 'Rotational Shift', type: 'rotational', startTime: '08:00', endTime: '20:00', gracePeriod: 15, breakDuration: 60, weeklyOffs: [0], isActive: true },
    ]);
    track('Shift', shifts.length);
    return shifts;
}

async function seedAccessZones(roleMap) {
    const existing = await AccessZone.countDocuments();
    if (existing > 0) { trackSkip('AccessZone', `${existing} zones already exist`); return; }

    const allRoleIds = Object.values(roleMap);
    const empAndAbove = [roleMap['Super Admin'], roleMap['Admin'], roleMap['HR'], roleMap['Security'], roleMap['Employee'], roleMap['Visitor Host']];
    const adminOnly = [roleMap['Super Admin'], roleMap['Admin']];
    const hrAccess = [roleMap['Super Admin'], roleMap['Admin'], roleMap['HR']];
    const secAccess = [roleMap['Super Admin'], roleMap['Admin'], roleMap['Security']];

    const zones = await AccessZone.insertMany([
        { name: 'Main Gate', description: 'Primary entrance and exit point of the premises', allowedRoles: allRoleIds, timeRestrictions: { enabled: false }, isActive: true, maxCapacity: 500 },
        { name: 'HR Floor', description: 'Human Resources department — 3rd floor', allowedRoles: hrAccess, timeRestrictions: { enabled: true, startTime: '08:00', endTime: '20:00', daysAllowed: [1, 2, 3, 4, 5] }, isActive: true, maxCapacity: 50 },
        { name: 'Server Room', description: 'Data center with restricted access — Basement Level 2', allowedRoles: adminOnly, timeRestrictions: { enabled: true, startTime: '06:00', endTime: '22:00', daysAllowed: [0, 1, 2, 3, 4, 5, 6] }, isActive: true, maxCapacity: 10 },
        { name: 'Cafeteria', description: 'Employee cafeteria and break room — Ground floor', allowedRoles: allRoleIds, timeRestrictions: { enabled: true, startTime: '07:00', endTime: '22:00', daysAllowed: [0, 1, 2, 3, 4, 5, 6] }, isActive: true, maxCapacity: 200 },
        { name: 'Board Room', description: 'Executive meeting room — 5th floor', allowedRoles: [...adminOnly, roleMap['HR']], timeRestrictions: { enabled: true, startTime: '09:00', endTime: '19:00', daysAllowed: [1, 2, 3, 4, 5] }, isActive: true, maxCapacity: 30 },
        { name: 'R&D Lab', description: 'Research and Development laboratory — 4th floor', allowedRoles: [...adminOnly, roleMap['Employee']], timeRestrictions: { enabled: true, startTime: '07:00', endTime: '23:00', daysAllowed: [1, 2, 3, 4, 5, 6] }, isActive: true, maxCapacity: 40 },
        { name: 'Finance Department', description: 'Finance and accounts department — 2nd floor', allowedRoles: [...adminOnly, roleMap['HR']], timeRestrictions: { enabled: true, startTime: '09:00', endTime: '18:00', daysAllowed: [1, 2, 3, 4, 5] }, isActive: true, maxCapacity: 35 },
        { name: 'Reception Area', description: 'Front reception and visitor waiting area', allowedRoles: allRoleIds, timeRestrictions: { enabled: false }, isActive: true, maxCapacity: 80 },
    ]);
    track('AccessZone', zones.length);
    return zones;
}

async function seedAccessPolicies(roleMap, zones) {
    const existing = await AccessPolicy.countDocuments();
    if (existing > 0) { trackSkip('AccessPolicy', `${existing} policies already exist`); return; }

    const allRoleIds = Object.values(roleMap);
    const policyData = [
        { name: 'Main Gate — Open Access', zone: zones[0]._id, roles: allRoleIds, timeFrom: '00:00', timeTo: '23:59', daysAllowed: [0, 1, 2, 3, 4, 5, 6], description: '24/7 access through main gate for all personnel', isActive: true },
        { name: 'HR Floor — Business Hours', zone: zones[1]._id, roles: [roleMap['Super Admin'], roleMap['Admin'], roleMap['HR']], timeFrom: '08:00', timeTo: '20:00', daysAllowed: [1, 2, 3, 4, 5], description: 'Weekday access for HR staff and management', isActive: true },
        { name: 'Server Room — Restricted', zone: zones[2]._id, roles: [roleMap['Super Admin'], roleMap['Admin']], timeFrom: '06:00', timeTo: '22:00', daysAllowed: [0, 1, 2, 3, 4, 5, 6], description: 'Admin-only access to data center', isActive: true },
        { name: 'Cafeteria — Extended Hours', zone: zones[3]._id, roles: allRoleIds, timeFrom: '07:00', timeTo: '22:00', daysAllowed: [0, 1, 2, 3, 4, 5, 6], description: 'Extended hours for all employees', isActive: true },
        { name: 'Board Room — Weekday Only', zone: zones[4]._id, roles: [roleMap['Super Admin'], roleMap['Admin'], roleMap['HR']], timeFrom: '09:00', timeTo: '19:00', daysAllowed: [1, 2, 3, 4, 5], description: 'Meeting room access during business hours', isActive: true },
        { name: 'R&D Lab — Extended Research', zone: zones[5]._id, roles: [roleMap['Super Admin'], roleMap['Admin'], roleMap['Employee']], timeFrom: '07:00', timeTo: '23:00', daysAllowed: [1, 2, 3, 4, 5, 6], description: 'R&D access including weekends', isActive: true },
        { name: 'Finance — Strict Hours', zone: zones[6]._id, roles: [roleMap['Super Admin'], roleMap['Admin'], roleMap['HR']], timeFrom: '09:00', timeTo: '18:00', daysAllowed: [1, 2, 3, 4, 5], description: 'Finance department business hours only', isActive: true },
        { name: 'Reception — Always Open', zone: zones[7]._id, roles: allRoleIds, timeFrom: '00:00', timeTo: '23:59', daysAllowed: [0, 1, 2, 3, 4, 5, 6], description: 'Reception area open at all times', isActive: true },
    ];

    const policies = await AccessPolicy.insertMany(policyData);
    track('AccessPolicy', policies.length);
    return policies;
}

async function seedUsers(roleMap) {
    const existing = await User.countDocuments({ email: { $ne: 'admin@securegate.com' } });
    if (existing >= 15) { trackSkip('User', `${existing} non-admin users already exist`); return; }

    const salt = await bcrypt.genSalt(12);
    const hash = await bcrypt.hash('Password@123', salt);

    const usersData = [
        // 3 Admins
        { name: 'Rajesh Kumar', email: 'rajesh.kumar@securegate.com', role: roleMap['Admin'] },
        { name: 'Priya Sharma', email: 'priya.sharma@securegate.com', role: roleMap['Admin'] },
        { name: 'Vikram Singh', email: 'vikram.singh@securegate.com', role: roleMap['Admin'] },
        // 2 HR
        { name: 'Anita Desai', email: 'anita.desai@securegate.com', role: roleMap['HR'] },
        { name: 'Suresh Patel', email: 'suresh.patel@securegate.com', role: roleMap['HR'] },
        // 2 Security
        { name: 'Ramesh Yadav', email: 'ramesh.yadav@securegate.com', role: roleMap['Security'] },
        { name: 'Deepak Verma', email: 'deepak.verma@securegate.com', role: roleMap['Security'] },
        // 2 Receptionists
        { name: 'Kavita Joshi', email: 'kavita.joshi@securegate.com', role: roleMap['Receptionist'] },
        { name: 'Neha Gupta', email: 'neha.gupta@securegate.com', role: roleMap['Receptionist'] },
        // 4 Employees
        { name: 'Amit Tiwari', email: 'amit.tiwari@securegate.com', role: roleMap['Employee'] },
        { name: 'Sneha Reddy', email: 'sneha.reddy@securegate.com', role: roleMap['Employee'] },
        { name: 'Karan Mehta', email: 'karan.mehta@securegate.com', role: roleMap['Employee'] },
        { name: 'Pooja Nair', email: 'pooja.nair@securegate.com', role: roleMap['Employee'] },
        // 2 Visitor Hosts
        { name: 'Arun Kapoor', email: 'arun.kapoor@securegate.com', role: roleMap['Visitor Host'] },
        { name: 'Divya Iyer', email: 'divya.iyer@securegate.com', role: roleMap['Visitor Host'] },
    ];

    const inserted = [];
    for (const u of usersData) {
        const exists = await User.findOne({ email: u.email });
        if (!exists) {
            const doc = await User.create({ name: u.name, email: u.email, passwordHash: hash, role: u.role, isActive: true });
            inserted.push(doc);
        }
    }
    track('User', inserted.length);
    if (inserted.length < usersData.length) trackSkip('User (partial)', `${usersData.length - inserted.length} users already existed`);
    return inserted;
}

async function seedEmployees(users, shifts, zones) {
    const existing = await Employee.countDocuments();
    if (existing >= 15) { trackSkip('Employee', `${existing} employees already exist`); return; }

    const departments = ['IT', 'HR', 'Finance', 'R&D', 'Security', 'Operations'];
    const designations = ['Senior Engineer', 'Manager', 'Analyst', 'Team Lead', 'Officer', 'Executive', 'Associate', 'Director'];

    const employeesData = users.map((user, i) => ({
        userId: user._id,
        employeeId: `EMP-${String(1001 + i).padStart(4, '0')}`,
        department: departments[i % departments.length],
        designation: designations[i % designations.length],
        shift: shifts[i % shifts.length]._id,
        accessZones: [zones[0]._id, zones[3]._id, zones[7]._id, zones[i % zones.length]._id],
        phone: `+91 ${9800000000 + Math.floor(Math.random() * 100000000)}`,
        address: ['Mumbai', 'Delhi', 'Bangalore', 'Pune', 'Hyderabad', 'Chennai'][i % 6] + ', India',
    }));

    const inserted = [];
    for (const e of employeesData) {
        const exists = await Employee.findOne({ $or: [{ userId: e.userId }, { employeeId: e.employeeId }] });
        if (!exists) {
            const doc = await Employee.create(e);
            inserted.push(doc);
        }
    }
    track('Employee', inserted.length);
    return inserted;
}

async function seedVisitors() {
    const existing = await Visitor.countDocuments();
    if (existing >= 20) { trackSkip('Visitor', `${existing} visitors already exist`); return; }

    const visitorsData = [
        { name: 'Sanjay Malhotra', phone: '+91 9876543210', email: 'sanjay.m@tcs.com', company: 'TCS', idType: 'Aadhar', idNumber: '1234-5678-9012' },
        { name: 'Meena Krishnan', phone: '+91 9876543211', email: 'meena.k@infosys.com', company: 'Infosys', idType: 'PAN', idNumber: 'ABCDE1234F' },
        { name: 'Rohit Aggarwal', phone: '+91 9876543212', email: 'rohit.a@wipro.com', company: 'Wipro', idType: 'Driving License', idNumber: 'DL-123456789' },
        { name: 'Sunita Bhat', phone: '+91 9876543213', email: 'sunita.b@hcl.com', company: 'HCL Technologies', idType: 'Passport', idNumber: 'J1234567' },
        { name: 'Manoj Saxena', phone: '+91 9876543214', email: 'manoj.s@reliance.com', company: 'Reliance Industries', idType: 'Aadhar', idNumber: '9876-5432-1098' },
        { name: 'Lakshmi Venkatesh', phone: '+91 9876543215', email: 'lakshmi.v@zoho.com', company: 'Zoho', idType: 'PAN', idNumber: 'FGHIJ5678K' },
        { name: 'Arjun Reddy', phone: '+91 9876543216', email: 'arjun.r@amazon.in', company: 'Amazon India', idType: 'Aadhar', idNumber: '5678-1234-9876' },
        { name: 'Nandini Rao', phone: '+91 9876543217', email: 'nandini.r@google.com', company: 'Google India', idType: 'Passport', idNumber: 'K9876543' },
        { name: 'Venkat Subramaniam', phone: '+91 9876543218', email: 'venkat.s@microsoft.com', company: 'Microsoft India', idType: 'Driving License', idNumber: 'KA-987654321' },
        { name: 'Padma Iyer', phone: '+91 9876543219', email: 'padma.i@accenture.com', company: 'Accenture', idType: 'Aadhar', idNumber: '4321-8765-2109' },
        { name: 'Girish Karnad', phone: '+91 9876543220', email: 'girish.k@deloitte.com', company: 'Deloitte', idType: 'PAN', idNumber: 'KLMNO2345P' },
        { name: 'Rekha Menon', phone: '+91 9876543221', email: 'rekha.m@cognizant.com', company: 'Cognizant', idType: 'Aadhar', idNumber: '6789-0123-4567' },
        { name: 'Vijay Tendulkar', phone: '+91 9876543222', email: 'vijay.t@ltimindtree.com', company: 'LTIMindtree', idType: 'Other', idNumber: 'GOV-98765' },
        { name: 'Asha Bhosle', phone: '+91 9876543223', email: 'asha.b@tatasteel.com', company: 'Tata Steel', idType: 'Driving License', idNumber: 'MH-123498765' },
        { name: 'Prakash Jha', phone: '+91 9876543224', email: 'prakash.j@bajaj.com', company: 'Bajaj Auto', idType: 'Aadhar', idNumber: '1111-2222-3333' },
        { name: 'Jaya Bachchan', phone: '+91 9876543225', email: 'jaya.b@hdfc.com', company: 'HDFC Bank', idType: 'PAN', idNumber: 'PQRST6789U' },
        { name: 'Mohan Das', phone: '+91 9876543226', email: 'mohan.d@icici.com', company: 'ICICI Bank', idType: 'Aadhar', idNumber: '4444-5555-6666' },
        // 3 Blacklisted
        { name: 'Ravi Shankar (Blacklisted)', phone: '+91 9876543227', email: 'ravi.s@unknown.com', company: 'Unknown Corp', idType: 'Other', idNumber: 'NA', isBlacklisted: true, blacklistReason: 'Caught attempting unauthorized access to server room on 15-Jan-2026' },
        { name: 'Neelam Kothari (Blacklisted)', phone: '+91 9876543228', email: 'neelam.k@suspect.com', company: 'Suspect LLC', idType: 'Other', idNumber: 'NA', isBlacklisted: true, blacklistReason: 'Violated visitor policy — photographed sensitive documents' },
        { name: 'Firoz Khan (Blacklisted)', phone: '+91 9876543229', email: 'firoz.k@banned.com', company: 'Banned Inc', idType: 'Other', idNumber: 'NA', isBlacklisted: true, blacklistReason: 'Aggressive behavior towards staff members — incident on 20-Dec-2025' },
    ];

    const inserted = [];
    for (const v of visitorsData) {
        const exists = await Visitor.findOne({ phone: v.phone });
        if (!exists) {
            const doc = await Visitor.create(v);
            inserted.push(doc);
        }
    }
    track('Visitor', inserted.length);
    return inserted;
}

async function seedVisits(visitors, hosts, zones) {
    const existing = await Visit.countDocuments();
    if (existing >= 25) { trackSkip('Visit', `${existing} visits already exist`); return; }

    // Only use non-blacklisted visitors
    const validVisitors = visitors.filter(v => !v.isBlacklisted);
    const purposes = ['Client Meeting', 'Job Interview', 'Vendor Discussion', 'Board Presentation', 'IT Audit', 'Delivery', 'Equipment Installation', 'Consulting', 'Training Session', 'Partnership Discussion'];

    const visitsData = [];
    const statuses = ['completed', 'completed', 'completed', 'completed', 'completed', 'completed', 'completed',
        'scheduled', 'scheduled', 'scheduled',
        'checked-in', 'checked-in',
        'approved', 'approved',
        'overstayed', 'overstayed', 'overstayed', 'overstayed', 'overstayed',
        'rejected', 'rejected', 'rejected',
        'completed', 'completed', 'completed'];

    for (let i = 0; i < 25; i++) {
        const visitor = validVisitors[i % validVisitors.length];
        const host = hosts[i % hosts.length];
        const zone = zones[i % zones.length];
        const status = statuses[i];
        const dayOffset = status === 'completed' ? Math.floor(Math.random() * 14) + 1 : (status === 'scheduled' ? -1 : 0); // negative = future
        const baseDate = daysAgo(dayOffset);
        const scheduledIn = hoursOnDate(baseDate, 9 + (i % 8), (i * 7) % 60);
        const scheduledOut = hoursOnDate(baseDate, 11 + (i % 8), (i * 13) % 60);

        const visit = {
            visitor: visitor._id,
            host: host._id,
            purpose: purposes[i % purposes.length],
            scheduledIn,
            scheduledOut,
            status,
            otp: randomOTP(),
            qrCode: randomQR(i),
            zone: zone._id,
            auditTrail: [{ action: 'visit_created', performedBy: host._id, timestamp: daysAgo(dayOffset + 1), details: `Pre-registered by ${host.name}` }],
        };

        if (['checked-in', 'approved', 'completed', 'overstayed'].includes(status)) {
            visit.actualIn = hoursOnDate(baseDate, 9 + (i % 6), (i * 11) % 60);
            visit.auditTrail.push({ action: 'visitor_checked_in', performedBy: host._id, timestamp: visit.actualIn, details: 'Visitor checked in at reception' });
        }
        if (status === 'approved') {
            visit.auditTrail.push({ action: 'visit_approved', performedBy: host._id, timestamp: hoursOnDate(baseDate, 9 + (i % 6) + 1), details: `Approved by host ${host.name}` });
        }
        if (status === 'completed') {
            visit.actualOut = hoursOnDate(baseDate, 12 + (i % 6), (i * 17) % 60);
            visit.auditTrail.push({ action: 'visitor_checked_out', performedBy: host._id, timestamp: visit.actualOut, details: 'Visitor departed' });
        }
        if (status === 'overstayed') {
            visit.auditTrail.push({ action: 'overstay_detected', timestamp: new Date(), details: `Visitor ${visitor.name} exceeded scheduled departure time` });
        }
        if (status === 'rejected') {
            visit.remarks = ['Host unavailable', 'Purpose not approved', 'Security clearance denied'][i % 3];
            visit.auditTrail.push({ action: 'visit_rejected', performedBy: host._id, timestamp: scheduledIn, details: `Rejected: ${visit.remarks}` });
        }

        visitsData.push(visit);
    }

    const inserted = await Visit.insertMany(visitsData);

    // Update visitor visitHistory references
    for (const visit of inserted) {
        await Visitor.findByIdAndUpdate(visit.visitor, { $push: { visitHistory: visit._id } });
    }

    track('Visit', inserted.length);
    return inserted;
}

async function seedAttendanceLogs(employees, shifts) {
    const existing = await AttendanceLog.countDocuments();
    if (existing >= 30) { trackSkip('AttendanceLog', `${existing} attendance logs already exist`); return; }

    const statusPool = ['present', 'present', 'present', 'present', 'late', 'late', 'early-exit', 'overtime', 'absent', 'half-day'];
    const logs = [];

    for (let day = 1; day <= 30; day++) {
        const emp = employees[(day - 1) % employees.length];
        if (!emp) continue;
        const dateObj = daysAgo(day);
        const shift = shifts.find(s => s._id.toString() === (emp.shift ? emp.shift.toString() : '')) || shifts[0];
        const status = statusPool[day % statusPool.length];

        const log = {
            employee: emp._id,
            date: dateObj,
            shift: shift._id,
            status,
        };

        if (status !== 'absent') {
            const baseHour = parseInt(shift.startTime.split(':')[0]) || 9;
            if (status === 'late') {
                log.checkIn = hoursOnDate(dateObj, baseHour + 1, 15 + (day % 30));
            } else {
                log.checkIn = hoursOnDate(dateObj, baseHour, day % 15);
            }

            const endHour = parseInt(shift.endTime.split(':')[0]) || 18;
            if (status === 'early-exit') {
                log.checkOut = hoursOnDate(dateObj, endHour - 2, 30);
                log.totalHours = parseFloat(((log.checkOut - log.checkIn) / 3600000).toFixed(2));
            } else if (status === 'overtime') {
                log.checkOut = hoursOnDate(dateObj, endHour + 2, 0);
                log.totalHours = parseFloat(((log.checkOut - log.checkIn) / 3600000).toFixed(2));
                log.overtimeHours = 2;
            } else if (status === 'half-day') {
                log.checkOut = hoursOnDate(dateObj, baseHour + 4, 30);
                log.totalHours = parseFloat(((log.checkOut - log.checkIn) / 3600000).toFixed(2));
            } else {
                log.checkOut = hoursOnDate(dateObj, endHour, 5 + (day % 20));
                log.totalHours = parseFloat(((log.checkOut - log.checkIn) / 3600000).toFixed(2));
            }
        }

        logs.push(log);
    }

    const inserted = await AttendanceLog.insertMany(logs);
    track('AttendanceLog', inserted.length);
    return inserted;
}

async function seedDeviceEvents(users, zones) {
    const existing = await DeviceEvent.countDocuments();
    if (existing >= 30) { trackSkip('DeviceEvent', `${existing} device events already exist`); return; }

    const deviceTypes = ['biometric', 'rfid', 'qr', 'door_controller'];
    const deviceIds = { biometric: 'BIO-001', rfid: 'RFID-001', qr: 'QR-001', door_controller: 'DOOR-001' };
    const events = [];

    for (let i = 0; i < 30; i++) {
        const user = users[i % users.length];
        const zone = zones[i % zones.length];
        const deviceType = deviceTypes[i % deviceTypes.length];
        const dayOffset = i % 7;
        const isEntry = i % 3 !== 2; // 2 out of 3 are entry/exit, 1 denied

        let eventType;
        if (i % 10 === 9) {
            eventType = 'denied';
        } else if (i % 2 === 0) {
            eventType = 'entry';
        } else {
            eventType = 'exit';
        }

        events.push({
            deviceType,
            deviceId: `${deviceIds[deviceType]}-${String(i + 1).padStart(2, '0')}`,
            userId: user._id,
            zone: zone._id,
            eventType,
            timestamp: hoursOnDate(daysAgo(dayOffset), 8 + (i % 14), (i * 7) % 60),
            rawPayload: { simulated: true, batchId: 'seed-data', index: i },
            reason: eventType === 'denied' ? ['Anti-passback violation', 'Role not authorized for this zone', 'Access not allowed at this time'][i % 3] : 'Access granted',
            isAntiPassbackViolation: eventType === 'denied' && i % 3 === 0,
        });
    }

    const inserted = await DeviceEvent.insertMany(events);
    track('DeviceEvent', inserted.length);
    return inserted;
}

async function seedHolidays() {
    const existing = await Holiday.countDocuments();
    if (existing >= 10) { trackSkip('Holiday', `${existing} holidays already exist`); return; }

    const year = now.getFullYear();
    const holidays = await Holiday.insertMany([
        { name: 'Republic Day', date: new Date(year, 0, 26), type: 'national', description: 'National holiday celebrating the Constitution of India' },
        { name: 'Holi', date: new Date(year, 2, 14), type: 'national', description: 'Festival of colours' },
        { name: 'Good Friday', date: new Date(year, 3, 18), type: 'optional', description: 'Christian holiday' },
        { name: 'Eid ul-Fitr', date: new Date(year, 3, 1), type: 'optional', description: 'End of Ramadan' },
        { name: 'Independence Day', date: new Date(year, 7, 15), type: 'national', description: 'National independence day' },
        { name: 'Ganesh Chaturthi', date: new Date(year, 8, 5), type: 'optional', description: 'Festival celebrating Lord Ganesh' },
        { name: 'Gandhi Jayanti', date: new Date(year, 9, 2), type: 'national', description: 'Birth anniversary of Mahatma Gandhi' },
        { name: 'Dussehra', date: new Date(year, 9, 12), type: 'national', description: 'Victory of good over evil' },
        { name: 'Diwali', date: new Date(year, 10, 1), type: 'national', description: 'Festival of lights' },
        { name: 'Christmas', date: new Date(year, 11, 25), type: 'national', description: 'Christmas Day' },
    ]);
    track('Holiday', holidays.length);
    return holidays;
}

async function seedNotifications(users) {
    const existing = await Notification.countDocuments();
    if (existing >= 20) { trackSkip('Notification', `${existing} notifications already exist`); return; }

    const types = ['overstay', 'unauthorized_access', 'host_approval', 'host_rejection', 'visitor_arrival', 'policy_violation', 'attendance_correction', 'system_alert', 'general'];
    const messages = [
        'Visitor Sanjay Malhotra has overstayed scheduled departure time by 45 minutes',
        'Unauthorized access attempt detected at Server Room by unknown credential',
        'Visitor Meena Krishnan has arrived — please confirm or reject the visit',
        'Host Arun Kapoor rejected the visit request from Rohit Aggarwal',
        'Visitor Sunita Bhat has checked in at Reception and is waiting for escort',
        'Employee Amit Tiwari attempted to access R&D Lab outside permitted hours',
        'Attendance correction request submitted by Sneha Reddy for 22-Feb-2026',
        'System maintenance scheduled for Sunday 02:00 AM — 04:00 AM IST',
        'New access policy "Weekend Lab Access" has been activated by Admin',
        'Visitor Manoj Saxena overstayed by 2 hours — security has been alerted',
        'Biometric device BIO-001 at Main Gate reported connection timeout',
        'Employee Karan Mehta marked late for 3 consecutive days — HR notified',
        'Visitor Arjun Reddy has been checked out successfully after board meeting',
        'Emergency drill scheduled for Floor 3 and Floor 4 — all zones locked for 15 min',
        'New shift rotation effective from next Monday — check your schedule',
        'RFID card of employee Pooja Nair flagged as possibly compromised',
        'Visitor Nandini Rao approved by host Divya Iyer for R&D Lab access',
        'Anti-passback violation detected: Employee attempted re-entry at Main Gate',
        'Monthly attendance report for January 2026 is now available',
        'Access policy for Finance Department updated — effective immediately',
    ];

    const notifs = [];
    for (let i = 0; i < 20; i++) {
        notifs.push({
            recipient: users[i % users.length]._id,
            type: types[i % types.length],
            message: messages[i],
            isRead: i < 8, // first 8 read, rest unread
            createdAt: hoursOnDate(daysAgo(i % 10), 8 + (i % 12), (i * 13) % 60),
        });
    }

    const inserted = await Notification.insertMany(notifs);
    track('Notification', inserted.length);
    return inserted;
}

async function seedAuditLogs(users) {
    const existing = await AuditLog.countDocuments();
    if (existing >= 25) { trackSkip('AuditLog', `${existing} audit logs already exist`); return; }

    const actions = [
        'user_login', 'user_login', 'user_logout', 'user_login',
        'create_user', 'update_user', 'deactivate_user',
        'create_employee', 'update_employee',
        'create_zone', 'update_zone',
        'create_policy',
        'create_visit', 'visitor_checkout',
        'create_visitor', 'blacklist_visitor',
        'device_event_entry', 'device_event_exit', 'device_event_denied',
        'create_shift', 'create_holiday',
        'attendance_correction_request', 'attendance_correction_approved',
        'force_logout', 'user_register',
    ];

    const targets = [
        'User', 'User', 'User', 'User',
        'User', 'User', 'User',
        'Employee', 'Employee',
        'AccessZone', 'AccessZone',
        'AccessPolicy',
        'Visit', 'Visit',
        'Visitor', 'Visitor',
        'DeviceEvent', 'DeviceEvent', 'DeviceEvent',
        'Shift', 'Holiday',
        'AttendanceLog', 'AttendanceLog',
        'User', 'User',
    ];

    const detailsPool = [
        { email: 'rajesh.kumar@securegate.com' },
        { email: 'priya.sharma@securegate.com' },
        { sessionDuration: '2h 15m' },
        { email: 'kavita.joshi@securegate.com' },
        { name: 'Amit Tiwari', role: 'Employee' },
        { updatedFields: ['designation', 'department'] },
        { email: 'test.inactive@securegate.com' },
        { employeeId: 'EMP-1010', department: 'IT' },
        { updatedFields: ['shift', 'accessZones'] },
        { name: 'Server Room' },
        { updatedFields: ['timeRestrictions'] },
        { name: 'R&D Lab Extended Access' },
        { visitorName: 'Sanjay Malhotra', purpose: 'Client Meeting' },
        { visitorName: 'Meena Krishnan' },
        { name: 'Rohit Aggarwal', phone: '+91 9876543212' },
        { name: 'Ravi Shankar', reason: 'Unauthorized access attempt' },
        { deviceType: 'biometric', zone: 'Main Gate' },
        { deviceType: 'rfid', zone: 'HR Floor' },
        { deviceType: 'qr', zone: 'Server Room', reason: 'Role not authorized' },
        { name: 'Night Shift', type: 'fixed' },
        { name: 'Republic Day', date: '2026-01-26' },
        { reason: 'Incorrect check-in time recorded' },
        { approvedBy: 'Anita Desai' },
        { targetUser: 'karan.mehta@securegate.com' },
        { email: 'neha.gupta@securegate.com', role: 'Receptionist' },
    ];

    const logs = [];
    for (let i = 0; i < 25; i++) {
        logs.push({
            actor: users[i % users.length]._id,
            actorName: users[i % users.length].name,
            action: actions[i],
            target: targets[i],
            details: detailsPool[i],
            ip: randomIP(),
            timestamp: hoursOnDate(daysAgo(i + 1), 8 + (i % 14), (i * 11) % 60),
        });
    }

    const inserted = await AuditLog.insertMany(logs);
    track('AuditLog', inserted.length);
    return inserted;
}

// ───────────── CAFETERIA SEED ─────────────
async function seedCafeteria(employees) {
    const existingMenus = await CafeteriaMenu.countDocuments();
    if (existingMenus >= 5) { trackSkip('Cafeteria', 'Cafeteria menus already exist'); return; }

    const dailyItems = [
        { name: 'Veg Thali', description: 'Roti, Dal, Sabzi, Rice, Dessert', isVegetarian: true },
        { name: 'Chicken Biryani', description: 'Flavorful chicken biryani with raita', isVegetarian: false },
        { name: 'Paneer Butter Masala', description: 'Paneer in rich gravy with 2 Rotis', isVegetarian: true },
        { name: 'Mixed Veg Salad', description: 'Healthy salad bowl', isVegetarian: true }
    ];

    const menus = [];
    // Seed for past 5 days and next 5 days
    for (let i = -5; i <= 5; i++) {
        const d = new Date(today);
        d.setDate(d.getDate() + i);
        
        menus.push({
            date: d,
            mealType: 'Lunch', // standard lunch menu
            items: dailyItems,
            isActive: true
        });
    }
    const insertedMenus = await CafeteriaMenu.insertMany(menus);
    track('CafeteriaMenu', insertedMenus.length);

    // Seed bookings
    const bookings = [];
    const statuses = ['booked', 'consumed', 'cancelled'];
    for (let i = 0; i < 30; i++) {
        const emp = employees[i % employees.length];
        const menu = insertedMenus[i % insertedMenus.length];
        
        let status = 'booked';
        if (menu.date < today) status = 'consumed';
        if (i % 7 === 0) status = 'cancelled';
        
        bookings.push({
            employee: emp._id,
            menu: menu._id,
            date: menu.date,
            status: status,
            token: `CAF-${randomOTP()}`,
            bookedAt: new Date(menu.date.getTime() - 24 * 60 * 60 * 1000)
        });
    }
    const insertedBookings = await CafeteriaBooking.insertMany(bookings);
    track('CafeteriaBooking', insertedBookings.length);
}

// ───────────── MAIN ─────────────

async function main() {
    const startTime = Date.now();
    console.log('╔══════════════════════════════════════════════════╗');
    console.log('║   SecureGate — Sample Data Seeder               ║');
    console.log('╚══════════════════════════════════════════════════╝\n');

    try {
        await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/enterprise_access_v2');
        console.log('✅ Connected to MongoDB\n');

        // 1. Load existing roles
        const roles = await Role.find();
        if (roles.length === 0) {
            console.error('❌ No roles found! Run "node seed/seedRoles.js" first.');
            process.exit(1);
        }
        const roleMap = {};
        roles.forEach(r => { roleMap[r.name] = r._id; });
        console.log(`📋 Found ${roles.length} existing roles\n`);

        // 2. Seed shifts
        console.log('⏳ Seeding shifts...');
        let shifts;
        try { shifts = await seedShifts(); } catch (e) { errors.push(`Shift: ${e.message}`); }
        if (!shifts) shifts = await Shift.find();

        // 3. Seed access zones
        console.log('⏳ Seeding access zones...');
        let zones;
        try { zones = await seedAccessZones(roleMap); } catch (e) { errors.push(`AccessZone: ${e.message}`); }
        if (!zones) zones = await AccessZone.find();

        // 4. Seed access policies
        console.log('⏳ Seeding access policies...');
        try { await seedAccessPolicies(roleMap, zones); } catch (e) { errors.push(`AccessPolicy: ${e.message}`); }

        // 5. Seed users
        console.log('⏳ Seeding users...');
        let users;
        try { users = await seedUsers(roleMap); } catch (e) { errors.push(`User: ${e.message}`); }
        const allUsers = await User.find({ isActive: true });

        // 6. Seed employees
        console.log('⏳ Seeding employees...');
        let employees;
        try { employees = await seedEmployees(users || allUsers.filter(u => u.email !== 'admin@securegate.com'), shifts, zones); } catch (e) { errors.push(`Employee: ${e.message}`); }
        if (!employees) employees = await Employee.find();

        // 7. Seed visitors
        console.log('⏳ Seeding visitors...');
        let visitors;
        try { visitors = await seedVisitors(); } catch (e) { errors.push(`Visitor: ${e.message}`); }
        if (!visitors) visitors = await Visitor.find();

        // 8. Seed visits
        console.log('⏳ Seeding visits...');
        try { await seedVisits(visitors, allUsers, zones); } catch (e) { errors.push(`Visit: ${e.message}`); }

        // 9. Seed attendance logs
        console.log('⏳ Seeding attendance logs...');
        try { await seedAttendanceLogs(employees, shifts); } catch (e) { errors.push(`AttendanceLog: ${e.message}`); }

        // 10. Seed device events
        console.log('⏳ Seeding device events...');
        try { await seedDeviceEvents(allUsers, zones); } catch (e) { errors.push(`DeviceEvent: ${e.message}`); }

        // 11. Seed holidays
        console.log('⏳ Seeding holidays...');
        try { await seedHolidays(); } catch (e) { errors.push(`Holiday: ${e.message}`); }

        // 12. Seed notifications
        console.log('⏳ Seeding notifications...');
        try { await seedNotifications(allUsers); } catch (e) { errors.push(`Notification: ${e.message}`); }

        // 13. Seed audit logs
        console.log('⏳ Seeding audit logs...');
        try { await seedAuditLogs(allUsers); } catch (e) { errors.push(`AuditLog: ${e.message}`); }

        // 14. Seed cafeteria
        console.log('⏳ Seeding cafeteria...');
        try { await seedCafeteria(employees); } catch (e) { errors.push(`Cafeteria: ${e.message}`); }

        // ─── Summary ───
        const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);
        console.log('\n╔══════════════════════════════════════════════════╗');
        console.log('║              SEED SUMMARY                        ║');
        console.log('╠══════════════════════════════════════════════════╣');
        for (const [col, count] of Object.entries(summary)) {
            console.log(`║  ✅ ${col.padEnd(20)} ${String(count).padStart(4)} records inserted  ║`);
        }
        if (Object.keys(skipped).length > 0) {
            console.log('╠══════════════════════════════════════════════════╣');
            for (const [col, reason] of Object.entries(skipped)) {
                console.log(`║  ⏭️  ${col.padEnd(20)} SKIPPED: ${reason}`);
            }
        }
        if (errors.length > 0) {
            console.log('╠══════════════════════════════════════════════════╣');
            errors.forEach(e => console.log(`║  ❌ ERROR: ${e}`));
        }
        console.log('╠══════════════════════════════════════════════════╣');
        console.log(`║  ⏱️  Total time: ${elapsed}s`.padEnd(51) + '║');
        console.log('╚══════════════════════════════════════════════════╝');

        console.log('\n🔑 All sample users password: Password@123');
        console.log('🔑 Super Admin: admin@securegate.com / Admin@1234\n');

    } catch (error) {
        console.error('\n❌ Fatal error:', error.message);
        console.error(error.stack);
    }

    process.exit(0);
}

main();
