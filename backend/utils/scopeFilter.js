// Data Scoping Helper — filters DB queries by user role and identity
// Used across all controllers to enforce role-based data visibility

const getScopeFilter = (user, module) => {
    const role = user.role?.name || user.role;
    const userId = user._id;

    // Super Admin and Admin see everything
    if (role === 'Super Admin' || role === 'Admin') return {};

    switch (module) {
        case 'attendance':
            if (role === 'HR') return {}; // HR sees all attendance
            return { ownEmployeeOnly: true }; // Require controller to resolve Employee ID

        case 'visits':
            if (role === 'Security' || role === 'Receptionist') return {}; // See all visits
            if (role === 'Employee') return { host: userId }; // Employees see their hosted visits
            if (role === 'Visitor') return {}; // Visitor controller handles own-only filtering
            return { host: userId }; // Employees see visits they're hosting

        case 'visitors':
            if (role === 'Security' || role === 'Receptionist') return {}; // See all visitors
            if (role === 'Employee') return {}; // Employees can see visitors to pre-register them
            return {}; // Default: all (controller should further filter)

        case 'audit':
            // Only Super Admin/Admin see all — others see their own actions
            return { actor: userId };

        case 'notifications':
            return { recipient: userId }; // Always own notifications only

        case 'employees':
            if (role === 'HR') return {}; // HR sees all employees
            return { userId: userId }; // Employee sees only own record

        case 'devices':
            if (role === 'Security') return {}; // Security sees all device events
            return { userId: userId }; // Others see own events

        case 'reports':
            if (role === 'HR') return {}; // HR sees all reports
            if (role === 'Security') return {}; // Security sees access reports
            return {}; // Controller further restricts

        default:
            return {};
    }
};

// Dashboard stats scoping — returns only relevant stats per role
const getDashboardScope = (user) => {
    const role = user.role?.name || user.role;

    return {
        showAllStats: ['Super Admin', 'Admin'].includes(role),
        showAttendance: ['Super Admin', 'Admin', 'HR', 'Employee'].includes(role),
        showVisitors: ['Super Admin', 'Admin', 'Security', 'Receptionist', 'Employee'].includes(role),
        showAccess: ['Super Admin', 'Admin', 'Security'].includes(role),
        showDevices: ['Super Admin', 'Admin', 'Security'].includes(role),
        showAudit: ['Super Admin', 'Admin'].includes(role),
        isOwnDataOnly: ['Employee', 'Visitor'].includes(role),
        userId: user._id
    };
};

module.exports = { getScopeFilter, getDashboardScope };
