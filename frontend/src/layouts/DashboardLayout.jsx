import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useSocket } from '../context/SocketContext';
import { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import api from '../services/api';

const menuItems = {
    'Super Admin': [
        { label: 'Dashboard', path: '/dashboard', icon: '📊' },
        { label: 'Users', path: '/users', icon: '👤' },
        { label: 'Employees', path: '/employees', icon: '👥' },
        { label: 'Access Zones', path: '/access/zones', icon: '🔒' },
        { label: 'Access Policies', path: '/access/policies', icon: '📋' },
        { label: 'Visitors', path: '/visitors', icon: '🧑‍💼' },
        { label: 'Visits', path: '/visits', icon: '📅' },
        { label: 'Attendance', path: '/attendance', icon: '⏱️' },
        { label: 'Cafeteria', path: '/cafeteria', icon: '🍲' },
        { label: 'Shifts', path: '/shifts', icon: '🔄' },
        { label: 'Holidays', path: '/holidays', icon: '🎉' },
        { label: 'Device Sim', path: '/devices', icon: '📱' },
        { label: 'Reports', path: '/reports', icon: '📈' },
        { label: 'Audit Logs', path: '/audit', icon: '📝' },
        { label: 'Reception', path: '/kiosk', icon: '🖥️' },
    ],
    'Admin': [
        { label: 'Dashboard', path: '/dashboard', icon: '📊' },
        { label: 'Users', path: '/users', icon: '👤' },
        { label: 'Employees', path: '/employees', icon: '👥' },
        { label: 'Access Zones', path: '/access/zones', icon: '🔒' },
        { label: 'Access Policies', path: '/access/policies', icon: '📋' },
        { label: 'Visitors', path: '/visitors', icon: '🧑‍💼' },
        { label: 'Visits', path: '/visits', icon: '📅' },
        { label: 'Attendance', path: '/attendance', icon: '⏱️' },
        { label: 'Cafeteria', path: '/cafeteria', icon: '🍲' },
        { label: 'Shifts', path: '/shifts', icon: '🔄' },
        { label: 'Holidays', path: '/holidays', icon: '🎉' },
        { label: 'Device Sim', path: '/devices', icon: '📱' },
        { label: 'Reports', path: '/reports', icon: '📈' },
        { label: 'Audit Logs', path: '/audit', icon: '📝' },
    ],
    'HR': [
        { label: 'Dashboard', path: '/dashboard', icon: '📊' },
        { label: 'Employees', path: '/employees', icon: '👥' },
        { label: 'Attendance', path: '/attendance', icon: '⏱️' },
        { label: 'Cafeteria', path: '/cafeteria', icon: '🍲' },
        { label: 'Shifts', path: '/shifts', icon: '🔄' },
        { label: 'Holidays', path: '/holidays', icon: '🎉' },
        { label: 'Device Sim', path: '/devices', icon: '📱' },
        { label: 'Reports', path: '/reports', icon: '📈' },
    ],
    'Security': [
        { label: 'Dashboard', path: '/dashboard', icon: '📊' },
        { label: 'Access Zones', path: '/access/zones', icon: '🔒' },
        { label: 'Visitors', path: '/visitors', icon: '🧑‍💼' },
        { label: 'Visits', path: '/visits', icon: '📅' },
        { label: 'Cafeteria', path: '/cafeteria', icon: '🍲' },
        { label: 'Device Sim', path: '/devices', icon: '📱' },
        { label: 'Reports', path: '/reports', icon: '📈' },
    ],
    'Receptionist': [
        { label: 'Dashboard', path: '/dashboard', icon: '📊' },
        { label: 'Visitors', path: '/visitors', icon: '🧑‍💼' },
        { label: 'Visits', path: '/visits', icon: '📅' },
        { label: 'Cafeteria', path: '/cafeteria', icon: '🍲' },
        { label: 'Device Sim', path: '/devices', icon: '📱' },
        { label: 'Reception', path: '/kiosk', icon: '🖥️' },
    ],
    'Employee': [
        { label: 'Dashboard', path: '/dashboard', icon: '📊' },
        { label: 'My Attendance', path: '/attendance', icon: '⏱️' },
        { label: 'Cafeteria', path: '/cafeteria', icon: '🍲' },
        { label: 'Pre-Register', path: '/visits/new', icon: '📅' },
        { label: 'Device Sim', path: '/devices', icon: '📱' },
    ],
    'Visitor Host': [
        { label: 'Dashboard', path: '/dashboard', icon: '📊' },
        { label: 'My Visitors', path: '/visits', icon: '📅' },
        { label: 'Pre-Register', path: '/visits/new', icon: '📅' },
    ],
};

export default function DashboardLayout({ children }) {
    const { user, logout } = useAuth();
    const { darkMode, toggleTheme } = useTheme();
    const { connected } = useSocket();
    const location = useLocation();
    const navigate = useNavigate();
    const [sidebarOpen, setSidebarOpen] = useState(true);
    const [notifications, setNotifications] = useState([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [showNotifs, setShowNotifs] = useState(false);

    const roleName = user?.role?.name || 'Employee';
    const items = menuItems[roleName] || menuItems['Employee'];

    useEffect(() => {
        const fetchNotifs = async () => {
            try {
                const { data } = await api.get('/notifications?limit=10');
                setNotifications(data.notifications || []);
                setUnreadCount(data.unreadCount || 0);
            } catch (e) { /* ignore */ }
        };
        fetchNotifs();
        const interval = setInterval(fetchNotifs, 30000);
        return () => clearInterval(interval);
    }, []);

    const handleLogout = async () => {
        await logout();
        navigate('/login');
    };

    return (
        <div className="flex h-screen overflow-hidden">
            {/* Sidebar */}
            <aside className={`${sidebarOpen ? 'w-64' : 'w-20'} transition-all duration-300 flex flex-col
        bg-gray-900 dark:bg-gray-950 border-r border-gray-800 text-white`}>
                <div className="p-4 flex items-center gap-3 border-b border-gray-800">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-xl font-bold shrink-0">
                        S
                    </div>
                    {sidebarOpen && (
                        <div className="overflow-hidden">
                            <h1 className="text-lg font-bold bg-gradient-to-r from-blue-400 to-indigo-400 bg-clip-text text-transparent">SecureGate</h1>
                            <p className="text-xs text-gray-400 truncate">{roleName}</p>
                        </div>
                    )}
                </div>

                <nav className="flex-1 overflow-y-auto py-4 px-2 space-y-1">
                    {items.map((item) => {
                        const active = location.pathname === item.path || location.pathname.startsWith(item.path + '/');
                        return (
                            <Link key={item.path} to={item.path}
                                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200
                  ${active
                                        ? 'bg-gradient-to-r from-blue-600/20 to-indigo-600/20 text-blue-400 border border-blue-500/30'
                                        : 'text-gray-400 hover:text-gray-200 hover:bg-gray-800'}`}>
                                <span className="text-lg shrink-0">{item.icon}</span>
                                {sidebarOpen && <span className="text-sm font-medium truncate">{item.label}</span>}
                            </Link>
                        );
                    })}
                </nav>

                <div className="p-4 border-t border-gray-800 space-y-2">
                    {sidebarOpen && (
                        <div className="flex items-center gap-2 px-2 py-1 text-sm text-gray-400">
                            <div className={`w-2 h-2 rounded-full ${connected ? 'bg-green-500' : 'bg-red-500'}`} />
                            <span>{connected ? 'Live' : 'Offline'}</span>
                        </div>
                    )}
                    <button onClick={() => setSidebarOpen(!sidebarOpen)}
                        className="w-full flex items-center justify-center gap-2 px-3 py-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg transition-colors">
                        <span>{sidebarOpen ? '◀' : '▶'}</span>
                        {sidebarOpen && <span className="text-sm">Collapse</span>}
                    </button>
                </div>
            </aside>

            {/* Main Content */}
            <div className="flex-1 flex flex-col overflow-hidden">
                {/* Top Bar */}
                <header className="h-16 flex items-center justify-between px-6 border-b border-gray-200 dark:border-gray-800 glass">
                    <div className="flex items-center gap-4">
                        <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-200">
                            {items.find(i => location.pathname === i.path || location.pathname.startsWith(i.path + '/'))?.label || 'SecureGate'}
                        </h2>
                    </div>

                    <div className="flex items-center gap-4">
                        {/* Theme toggle */}
                        <button onClick={toggleTheme}
                            className="p-2 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-800 transition-colors" title="Toggle theme">
                            {darkMode ? '☀️' : '🌙'}
                        </button>

                        {/* Notifications */}
                        <div className="relative">
                            <button onClick={() => setShowNotifs(!showNotifs)}
                                className="p-2 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-800 transition-colors relative">
                                🔔
                                {unreadCount > 0 && (
                                    <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center">
                                        {unreadCount > 9 ? '9+' : unreadCount}
                                    </span>
                                )}
                            </button>
                            {showNotifs && (
                                <div className="absolute right-0 top-12 w-80 card shadow-xl z-50 max-h-96 overflow-y-auto">
                                    <div className="p-3 border-b border-gray-200 dark:border-gray-800 flex justify-between items-center">
                                        <span className="font-semibold text-sm">Notifications</span>
                                        <button onClick={async () => { await api.put('/notifications/read-all'); setUnreadCount(0); }}
                                            className="text-xs text-blue-500 hover:text-blue-400">Mark all read</button>
                                    </div>
                                    {notifications.length === 0 ? (
                                        <div className="p-4 text-center text-gray-400 text-sm">No notifications</div>
                                    ) : notifications.map(n => (
                                        <div key={n._id} className={`p-3 border-b border-gray-100 dark:border-gray-800 text-sm
                      ${!n.isRead ? 'bg-blue-50 dark:bg-blue-900/20' : ''}`}>
                                            <p className="text-gray-700 dark:text-gray-300">{n.message}</p>
                                            <p className="text-gray-400 text-xs mt-1">{new Date(n.createdAt).toLocaleString()}</p>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* User */}
                        <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white text-sm font-bold">
                                {user?.name?.charAt(0) || 'U'}
                            </div>
                            {sidebarOpen && <span className="text-sm font-medium text-gray-700 dark:text-gray-300 hidden md:block">{user?.name}</span>}
                            <button onClick={handleLogout}
                                className="text-sm text-gray-500 hover:text-red-500 transition-colors" title="Logout">
                                ⏻
                            </button>
                        </div>
                    </div>
                </header>

                {/* Page Content */}
                <main className="flex-1 overflow-y-auto p-6 bg-gray-50 dark:bg-gray-950">
                    <div className="fade-in">
                        {children}
                    </div>
                </main>
            </div>
        </div>
    );
}
