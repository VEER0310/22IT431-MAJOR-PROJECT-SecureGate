import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import DashboardLayout from './layouts/DashboardLayout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Users from './pages/Users';
import Employees from './pages/Employees';
import Visitors from './pages/Visitors';
import Visits from './pages/Visits';
import AccessZones from './pages/AccessZones';
import AccessPolicies from './pages/AccessPolicies';
import Attendance from './pages/Attendance';
import DeviceSimulation from './pages/DeviceSimulation';
import Shifts from './pages/Shifts';
import Holidays from './pages/Holidays';
import Reports from './pages/Reports';
import AuditLogs from './pages/AuditLogs';
import ReceptionKiosk from './pages/ReceptionKiosk';

const allRoles = ['Super Admin', 'Admin', 'HR', 'Security', 'Receptionist', 'Employee', 'Visitor Host'];
const adminRoles = ['Super Admin', 'Admin'];
const hrRoles = ['Super Admin', 'Admin', 'HR'];
const securityRoles = ['Super Admin', 'Admin', 'Security'];
const receptionRoles = ['Super Admin', 'Admin', 'Receptionist', 'Security'];

function LayoutWrapper({ children, roles }) {
    return (
        <ProtectedRoute roles={roles}>
            <DashboardLayout>{children}</DashboardLayout>
        </ProtectedRoute>
    );
}

export default function App() {
    const { user, loading } = useAuth();

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gray-950">
                <div className="flex flex-col items-center gap-4">
                    <div className="w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
                    <p className="text-gray-400 text-lg">Loading SecureGate...</p>
                </div>
            </div>
        );
    }

    return (
        <Routes>
            <Route path="/login" element={user ? <Navigate to="/dashboard" /> : <Login />} />

            <Route path="/dashboard" element={<LayoutWrapper roles={allRoles}><Dashboard /></LayoutWrapper>} />
            <Route path="/users" element={<LayoutWrapper roles={adminRoles}><Users /></LayoutWrapper>} />
            <Route path="/employees" element={<LayoutWrapper roles={hrRoles}><Employees /></LayoutWrapper>} />
            <Route path="/visitors" element={<LayoutWrapper roles={[...securityRoles, 'Receptionist', 'Visitor Host']}><Visitors /></LayoutWrapper>} />
            <Route path="/visits" element={<LayoutWrapper roles={allRoles}><Visits /></LayoutWrapper>} />
            <Route path="/visits/new" element={<LayoutWrapper roles={allRoles}><Visits /></LayoutWrapper>} />
            <Route path="/access/zones" element={<LayoutWrapper roles={securityRoles}><AccessZones /></LayoutWrapper>} />
            <Route path="/access/policies" element={<LayoutWrapper roles={securityRoles}><AccessPolicies /></LayoutWrapper>} />
            <Route path="/attendance" element={<LayoutWrapper roles={[...hrRoles, 'Employee']}><Attendance /></LayoutWrapper>} />
            <Route path="/devices" element={<LayoutWrapper roles={securityRoles}><DeviceSimulation /></LayoutWrapper>} />
            <Route path="/shifts" element={<LayoutWrapper roles={hrRoles}><Shifts /></LayoutWrapper>} />
            <Route path="/holidays" element={<LayoutWrapper roles={hrRoles}><Holidays /></LayoutWrapper>} />
            <Route path="/reports" element={<LayoutWrapper roles={[...adminRoles, 'HR', 'Security', 'Receptionist']}><Reports /></LayoutWrapper>} />
            <Route path="/audit" element={<LayoutWrapper roles={adminRoles}><AuditLogs /></LayoutWrapper>} />
            <Route path="/kiosk" element={<ProtectedRoute roles={receptionRoles}><ReceptionKiosk /></ProtectedRoute>} />

            <Route path="/" element={<Navigate to={user ? '/dashboard' : '/login'} />} />
            <Route path="*" element={<Navigate to="/" />} />
        </Routes>
    );
}
