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
import Cafeteria from './pages/Cafeteria';

// Visitor Portal Pages
import VisitorLogin from './pages/visitor/VisitorLogin';
import VisitorRegister from './pages/visitor/VisitorRegister';
import VisitorDashboard from './pages/visitor/VisitorDashboard';
import VisitorRequestVisit from './pages/visitor/VisitorRequestVisit';
import VisitorVisits from './pages/visitor/VisitorVisits';
import VisitorVisitDetail from './pages/visitor/VisitorVisitDetail';
import VisitorProfile from './pages/visitor/VisitorProfile';
import VisitorNotifications from './pages/visitor/VisitorNotifications';

const allRoles = ['Super Admin', 'Admin', 'HR', 'Security', 'Receptionist', 'Employee'];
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

// Visitor route guard — only allows Visitor role
function VisitorRoute({ children }) {
    const { user, loading } = useAuth();
    if (loading) return <div className="min-h-screen bg-gray-950 flex items-center justify-center"><div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" /></div>;
    if (!user) return <Navigate to="/visitor/login" />;
    if (user.role?.name !== 'Visitor') return <Navigate to="/dashboard" />;
    return children;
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
            {/* Main Login */}
            <Route path="/login" element={user ? (user.role?.name === 'Visitor' ? <Navigate to="/visitor/dashboard" /> : <Navigate to="/dashboard" />) : <Login />} />

            {/* Visitor Portal — Public Routes */}
            <Route path="/visitor/login" element={user?.role?.name === 'Visitor' ? <Navigate to="/visitor/dashboard" /> : <VisitorLogin />} />
            <Route path="/visitor/register" element={<VisitorRegister />} />

            {/* Visitor Portal — Protected Routes */}
            <Route path="/visitor/dashboard" element={<VisitorRoute><VisitorDashboard /></VisitorRoute>} />
            <Route path="/visitor/request-visit" element={<VisitorRoute><VisitorRequestVisit /></VisitorRoute>} />
            <Route path="/visitor/visits" element={<VisitorRoute><VisitorVisits /></VisitorRoute>} />
            <Route path="/visitor/visits/:id" element={<VisitorRoute><VisitorVisitDetail /></VisitorRoute>} />
            <Route path="/visitor/profile" element={<VisitorRoute><VisitorProfile /></VisitorRoute>} />
            <Route path="/visitor/notifications" element={<VisitorRoute><VisitorNotifications /></VisitorRoute>} />
            <Route path="/visitor/simulate" element={<VisitorRoute><DeviceSimulation /></VisitorRoute>} />

            {/* Admin/Employee Dashboard Routes */}
            <Route path="/dashboard" element={<LayoutWrapper roles={allRoles}><Dashboard /></LayoutWrapper>} />
            <Route path="/users" element={<LayoutWrapper roles={adminRoles}><Users /></LayoutWrapper>} />
            <Route path="/employees" element={<LayoutWrapper roles={hrRoles}><Employees /></LayoutWrapper>} />
            <Route path="/visitors" element={<LayoutWrapper roles={[...securityRoles, 'Receptionist']}><Visitors /></LayoutWrapper>} />
            <Route path="/visits" element={<LayoutWrapper roles={allRoles}><Visits /></LayoutWrapper>} />
            <Route path="/visits/new" element={<LayoutWrapper roles={allRoles}><Visits /></LayoutWrapper>} />
            <Route path="/access/zones" element={<LayoutWrapper roles={securityRoles}><AccessZones /></LayoutWrapper>} />
            <Route path="/access/policies" element={<LayoutWrapper roles={securityRoles}><AccessPolicies /></LayoutWrapper>} />
            <Route path="/attendance" element={<LayoutWrapper roles={[...hrRoles, 'Employee']}><Attendance /></LayoutWrapper>} />
            <Route path="/cafeteria" element={<LayoutWrapper roles={allRoles}><Cafeteria /></LayoutWrapper>} />
            <Route path="/devices" element={<LayoutWrapper roles={allRoles}><DeviceSimulation /></LayoutWrapper>} />
            <Route path="/shifts" element={<LayoutWrapper roles={hrRoles}><Shifts /></LayoutWrapper>} />
            <Route path="/holidays" element={<LayoutWrapper roles={hrRoles}><Holidays /></LayoutWrapper>} />
            <Route path="/reports" element={<LayoutWrapper roles={[...adminRoles, 'HR', 'Security', 'Receptionist']}><Reports /></LayoutWrapper>} />
            <Route path="/audit" element={<LayoutWrapper roles={adminRoles}><AuditLogs /></LayoutWrapper>} />
            <Route path="/kiosk" element={<ProtectedRoute roles={receptionRoles}><ReceptionKiosk /></ProtectedRoute>} />

            {/* Default Routes */}
            <Route path="/" element={<Navigate to={user ? (user.role?.name === 'Visitor' ? '/visitor/dashboard' : '/dashboard') : '/login'} />} />
            <Route path="*" element={<Navigate to="/" />} />
        </Routes>
    );
}
