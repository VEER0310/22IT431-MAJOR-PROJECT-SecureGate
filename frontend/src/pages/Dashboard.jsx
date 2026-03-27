import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import api from '../services/api';
import StatCard from '../components/StatCard';
import DataTable from '../components/DataTable';
import { SkeletonCard } from '../components/Skeleton';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, ArcElement, Title, Tooltip, Legend } from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Title, Tooltip, Legend);

export default function Dashboard() {
    const { user } = useAuth();
    const { socket } = useSocket();
    const [stats, setStats] = useState(null);
    const [recentEvents, setRecentEvents] = useState([]);
    const [visitorsInside, setVisitorsInside] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchData = async () => {
            try {
                const [statsRes, eventsRes, visitorsRes] = await Promise.all([
                    api.get('/reports/dashboard'),
                    api.get('/devices/events?limit=10'),
                    api.get('/visits/inside')
                ]);
                setStats(statsRes.data);
                setRecentEvents(eventsRes.data.events || []);
                setVisitorsInside(visitorsRes.data || []);
            } catch (err) { console.error('Dashboard fetch error:', err); }
            finally { setLoading(false); }
        };
        fetchData();
    }, []);

    useEffect(() => {
        if (!socket) return;
        socket.emit('join_dashboard', 'main');
        const handleEvent = (event) => setRecentEvents(prev => [event, ...prev].slice(0, 10));
        const handleVisitorChange = () => {
            api.get('/visits/inside').then(({ data }) => setVisitorsInside(data || [])).catch(() => { });
        };
        socket.on('device_event', handleEvent);
        socket.on('visitor_checkin', handleVisitorChange);
        socket.on('visitor_checkout', handleVisitorChange);
        socket.on('visitor_overstay', handleVisitorChange);
        return () => {
            socket.emit('leave_dashboard', 'main');
            socket.off('device_event', handleEvent);
            socket.off('visitor_checkin', handleVisitorChange);
            socket.off('visitor_checkout', handleVisitorChange);
            socket.off('visitor_overstay', handleVisitorChange);
        };
    }, [socket]);

    if (loading) return (
        <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map(i => <SkeletonCard key={i} />)}
            </div>
        </div>
    );

    const eventColumns = [
        { header: 'Time', render: r => new Date(r.timestamp).toLocaleTimeString() },
        {
            header: 'Type', render: r => (
                <span className={`px-2 py-1 rounded-full text-xs font-medium ${r.eventType === 'entry' ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400' : r.eventType === 'exit' ? 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400' : 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400'}`}>
                    {r.eventType}
                </span>
            )
        },
        { header: 'Person', render: r => r.userId?.name || r.visitorId?.name || 'N/A' },
        { header: 'Zone', render: r => r.zone?.name || 'N/A' },
        { header: 'Device', accessor: 'deviceType' }
    ];

    const attendanceData = {
        labels: ['Present', 'Late', 'Absent', 'Half Day'],
        datasets: [{
            data: [
                stats?.todayAttendance - (stats?.todayLate || 0) || 0, 
                stats?.todayLate || 0, 
                Math.max(0, (stats?.totalEmployees || 0) - (stats?.todayAttendance || 0) - (stats?.todayHalfDay || 0)),
                stats?.todayHalfDay || 0
            ],
            backgroundColor: ['#10b981', '#f59e0b', '#ef4444', '#f97316'], borderWidth: 0
        }]
    };

    if (user?.role?.name === 'Employee') {
        return (
            <div className="space-y-6">
                <div className="flex items-center justify-between">
                    <div>
                        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Welcome back, {user?.name}</h1>
                        <p className="text-gray-500 dark:text-gray-400 mt-1">Here is your daily summary</p>
                    </div>
                    <div className="text-sm text-gray-500">{new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <StatCard title="Today's Device Events" value={stats?.todayEvents || 0} icon="📱" color="purple" />
                    <StatCard title="Access Denied" value={stats?.todayDenied || 0} icon="⚠️" color="red" />
                    <StatCard title="Active Visits" value={stats?.activeVisits || 0} icon="🧑‍💼" color="green" />
                </div>

                <div className="grid grid-cols-1 gap-6">
                    <div className="card p-4">
                        <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-200 mb-4">Your Recent Access Logs</h3>
                        <DataTable columns={eventColumns} data={recentEvents} emptyMessage="No recent accesses today" />
                    </div>
                </div>
            </div>
        );
    }

    // Role-specific Return Logic
    const roleActionTitle = user?.role?.name === 'Security' ? 'Security Operations Command' :
        user?.role?.name === 'HR' ? 'Human Resources Dashboard' :
            user?.role?.name === 'Receptionist' ? 'Visitor Management Hub' :
                'System Overview';

    const getRoleStatCards = () => {
        switch (user?.role?.name) {
            case 'Security':
                return (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                        <StatCard title="Visitors Inside" value={visitorsInside.length} icon="🧑‍🤝‍🧑" color="blue" />
                        <StatCard title="Overstayed" value={stats?.overstayedVisits || 0} icon="⚠️" color="red" />
                        <StatCard title="Access Denied" value={stats?.todayDenied || 0} icon="🚫" color="orange" />
                        <StatCard title="Total Events" value={stats?.todayEvents || 0} icon="📱" color="purple" />
                    </div>
                );
            case 'HR':
                return (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                        <StatCard title="Total Employees" value={stats?.totalEmployees || 0} icon="👥" color="blue" />
                        <StatCard title="Present Today" value={stats?.todayAttendance || 0} icon="✅" color="green" />
                        <StatCard title="Absent" value={(stats?.totalEmployees - stats?.todayAttendance) || 0} icon="❌" color="red" />
                        <StatCard title="Active Visits" value={stats?.activeVisits || 0} icon="🧑‍💼" color="purple" />
                    </div>
                );
            case 'Receptionist':
                return (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                        <StatCard title="Expected Today" value={stats?.activeVisits + stats?.overstayedVisits || 0} icon="📅" color="blue" />
                        <StatCard title="Currently Inside" value={visitorsInside.length} icon="🚪" color="green" />
                        <StatCard title="Overstayed" value={stats?.overstayedVisits || 0} icon="⚠️" color="red" />
                        <StatCard title="Total Visitors" value={stats?.totalVisitors || 0} icon="📊" color="purple" />
                    </div>
                );
            default: // Admin / Super Admin
                return (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                        <StatCard title="Total Employees" value={stats?.totalEmployees || 0} icon="👥" color="blue" />
                        <StatCard title="Active Visitors" value={stats?.activeVisits || 0} icon="🧑‍💼" color="green" />
                        <StatCard title="Overstayed" value={stats?.overstayedVisits || 0} icon="⚠️" color="red" />
                        <StatCard title="Today's Events" value={stats?.todayEvents || 0} icon="📱" color="purple" />
                    </div>
                );
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{roleActionTitle}</h1>
                    <p className="text-gray-500 dark:text-gray-400 mt-1">Hello, {user?.name}. Here is your specialized overview.</p>
                </div>
                <div className="text-sm text-gray-500 hidden md:block">
                    {new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                </div>
            </div>

            {getRoleStatCards()}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2">
                    <div className="card p-4">
                        <div className="flex justify-between items-center mb-4">
                            <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-200">Live Access Logs</h3>
                            <span className="flex items-center gap-1 text-xs text-green-500 animate-pulse">
                                <span className="w-2 h-2 bg-green-500 rounded-full"></span> Live
                            </span>
                        </div>
                        <DataTable columns={eventColumns} data={recentEvents} emptyMessage="No recent events" />
                    </div>
                </div>
                <div className="space-y-6">
                    {['Admin', 'Super Admin', 'HR'].includes(user?.role?.name) && (
                        <div className="card p-4">
                            <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-200 mb-4">Attendance Distribution</h3>
                            <div className="w-48 h-48 mx-auto">
                                <Doughnut data={attendanceData} options={{ plugins: { legend: { position: 'bottom', labels: { color: '#9ca3af', font: { size: 11 } } } }, cutout: '65%' }} />
                            </div>
                        </div>
                    )}

                    <div className="card p-4">
                        <div className="flex justify-between items-center mb-3">
                            <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-200">Visitors Inside</h3>
                            <span className="text-xs bg-gray-100 dark:bg-gray-800 px-2 py-0.5 rounded-full">{visitorsInside.length}</span>
                        </div>
                        <div className="space-y-2 max-h-[300px] overflow-y-auto">
                            {visitorsInside.length === 0 ? (
                                <p className="text-gray-400 text-sm text-center py-4">No visitors currently inside</p>
                            ) : visitorsInside.map(v => (
                                <div key={v._id} className={`flex items-center justify-between px-3 py-2 rounded-lg ${v.status === 'overstayed' ? 'bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800' : 'bg-gray-50 dark:bg-gray-800/50'}`}>
                                    <div>
                                        <p className="text-sm font-medium text-gray-700 dark:text-gray-300">{v.visitor?.name}</p>
                                        <p className="text-xs text-gray-400">Host: {v.host?.name}</p>
                                    </div>
                                    {v.status === 'overstayed' && <span className="text-xs bg-red-500 text-white px-2 py-0.5 rounded-full">Overstayed</span>}
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
