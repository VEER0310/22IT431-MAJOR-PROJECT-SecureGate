import { useState, useEffect } from 'react';
import api from '../services/api';
import DataTable from '../components/DataTable';
import { SkeletonTable } from '../components/Skeleton';
import { useToast } from '../components/Toast';
import Modal from '../components/Modal';
import StatCard from '../components/StatCard';
import { useAuth } from '../context/AuthContext';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend } from 'chart.js';
import { Bar } from 'react-chartjs-2';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

export default function Attendance() {
    const [logs, setLogs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [pending, setPending] = useState([]);
    const [tab, setTab] = useState('logs');
    const [dateFilter, setDateFilter] = useState('');
    const [reportData, setReportData] = useState(null);
    const [reportDate, setReportDate] = useState({ year: new Date().getFullYear(), month: new Date().getMonth() + 1 });
    const [employees, setEmployees] = useState([]); 
    const [selectedEmployeeId, setSelectedEmployeeId] = useState('');
    const [correctionModal, setCorrectionModal] = useState({ isOpen: false, logId: null, data: { reason: '', correctedCheckIn: '', correctedCheckOut: '' } });
    const toast = useToast();
    const { user } = useAuth();
    const isEmployee = user?.role?.name === 'Employee';

    useEffect(() => {
        const fetchBase = async () => {
            if (!isEmployee) {
                try {
                    const { data } = await api.get('/employees');
                    setEmployees(data.employees || []);
                    if (data.employees?.length > 0 && !selectedEmployeeId) {
                        setSelectedEmployeeId(data.employees[0]._id);
                    }
                } catch (e) { /* ignore */ }
            } else {
                try {
                    const { data } = await api.get('/attendance');
                    const myEmpId = data.logs[0]?.employee?._id;
                    if (myEmpId) setSelectedEmployeeId(myEmpId);
                } catch (e) { /* ignore */ }
            }
        };
        fetchBase();
    }, []);

    useEffect(() => {
        const fetch = async () => {
            setLoading(true);
            try {
                if (tab === 'logs') {
                    const filter = dateFilter ? `?date=${dateFilter}` : '';
                    const [logsRes, pendingRes] = await Promise.all([
                        api.get(`/attendance${filter}`),
                        api.get('/attendance/corrections/pending').catch(() => ({ data: [] }))
                    ]);
                    setLogs(logsRes.data.logs || []);
                    setPending(pendingRes.data || []);
                } else if (tab === 'report' && selectedEmployeeId) {
                    const { data } = await api.get(`/attendance/report?employeeId=${selectedEmployeeId}&year=${reportDate.year}&month=${reportDate.month}`);
                    setReportData(data);
                }
            } catch (e) { toast.error('Failed to load data'); } finally { setLoading(false); }
        };
        fetch();
    }, [tab, dateFilter, reportDate, selectedEmployeeId]);

    const handleApproval = async (id, approved) => {
        try {
            await api.post('/attendance/corrections/approve', { attendanceId: id, approved });
            toast.success(`Correction ${approved ? 'approved' : 'rejected'}`);
            setDateFilter(d => d + ' '); // trigger re-fetch
        } catch (e) { toast.error('Failed'); }
    };

    const submitCorrectionRequest = async (e) => {
        e.preventDefault();
        try {
            await api.post('/attendance/corrections/request', {
                attendanceId: correctionModal.logId,
                ...correctionModal.data
            });
            toast.success('Correction request submitted');
            setCorrectionModal({ isOpen: false, logId: null, data: { reason: '', correctedCheckIn: '', correctedCheckOut: '' } });
            setDateFilter(d => d + ' '); // trigger re-fetch
        } catch (error) { toast.error(error.response?.data?.message || 'Failed to submit request'); }
    };

    const logColumns = [
        { header: 'Employee', render: r => r.employee?.userId?.name || 'N/A' },
        { header: 'Date', render: r => r.date ? new Date(r.date).toLocaleDateString() : '-' },
        { header: 'Check In', render: r => r.checkIn ? new Date(r.checkIn).toLocaleTimeString() : '-' },
        { header: 'Check Out', render: r => r.checkOut ? new Date(r.checkOut).toLocaleTimeString() : '-' },
        { header: 'Hours', render: r => r.totalHours?.toFixed(1) || '0' },
        { header: 'OT', render: r => r.overtimeHours?.toFixed(1) || '0' },
        {
            header: 'Status', render: r => {
                const c = { present: 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400', late: 'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400', absent: 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400', 'early-exit': 'bg-orange-100 dark:bg-orange-900/30 text-orange-700', overtime: 'bg-purple-100 dark:bg-purple-900/30 text-purple-700' };
                return <span className={`px-2 py-1 rounded-full text-xs font-medium ${c[r.status] || 'bg-gray-100 text-gray-600'}`}>{r.status}</span>;
            }
        },
        {
            header: 'Correction', render: r =>
                r.correctionRequested ? (r.correctionApproved ? '✅ Approved' : '⏳ Pending') :
                    (user?.role?.name === 'Employee' ? <button onClick={() => setCorrectionModal({ isOpen: true, logId: r._id, data: { reason: '', correctedCheckIn: r.checkIn ? new Date(r.checkIn).toISOString().slice(0, 16) : '', correctedCheckOut: r.checkOut ? new Date(r.checkOut).toISOString().slice(0, 16) : '' } })} className="text-xs btn-secondary px-2 py-1">Request</button> : '-')
        }
    ];

    const pendingColumns = [
        { header: 'Employee', render: r => r.employee?.userId?.name || 'N/A' },
        { header: 'Date', render: r => r.date ? new Date(r.date).toLocaleDateString() : '-' },
        { header: 'Reason', render: r => r.correctionDetails?.reason || '-' },
        {
            header: 'Actions', render: r => (
                <div className="flex gap-2">
                    <button onClick={() => handleApproval(r._id, true)} className="text-xs btn-success px-2 py-1">Approve</button>
                    <button onClick={() => handleApproval(r._id, false)} className="text-xs btn-danger px-2 py-1">Reject</button>
                </div>
            )
        }
    ];

    return (
        <div className="space-y-6">
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Attendance</h1>
            <div className="flex gap-4 items-center">
                <div className="flex gap-2">
                    <button onClick={() => setTab('logs')} className={`px-4 py-2 rounded-lg text-sm font-medium ${tab === 'logs' ? 'bg-blue-600 text-white' : 'bg-gray-200 dark:bg-gray-800 text-gray-600 dark:text-gray-400'}`}>Daily Logs</button>
                    <button onClick={() => setTab('report')} className={`px-4 py-2 rounded-lg text-sm font-medium ${tab === 'report' ? 'bg-blue-600 text-white' : 'bg-gray-200 dark:bg-gray-800 text-gray-600 dark:text-gray-400'}`}>Monthly Report</button>
                    <button onClick={() => setTab('pending')} className={`px-4 py-2 rounded-lg text-sm font-medium ${tab === 'pending' ? 'bg-blue-600 text-white' : 'bg-gray-200 dark:bg-gray-800 text-gray-600 dark:text-gray-400'}`}>Corrections ({pending.length})</button>
                </div>
                {tab === 'logs' && <input type="date" value={dateFilter} onChange={e => setDateFilter(e.target.value)} className="input-field max-w-xs shadow-sm" />}
                {tab === 'report' && (
                    <div className="flex gap-2">
                        {!isEmployee && (
                            <select value={selectedEmployeeId} onChange={e => setSelectedEmployeeId(e.target.value)} className="input-field shadow-sm max-w-[200px]">
                                {employees.map(e => <option key={e._id} value={e._id}>{e.userId?.name}</option>)}
                            </select>
                        )}
                        <select value={reportDate.month} onChange={e => setReportDate(p => ({ ...p, month: parseInt(e.target.value) }))} className="input-field shadow-sm">
                            {Array.from({ length: 12 }, (_, i) => <option key={i+1} value={i+1}>{new Date(0, i).toLocaleString(undefined, { month: 'long' })}</option>)}
                        </select>
                        <select value={reportDate.year} onChange={e => setReportDate(p => ({ ...p, year: parseInt(e.target.value) }))} className="input-field shadow-sm">
                            {[2024, 2025, 2026].map(y => <option key={y} value={y}>{y}</option>)}
                        </select>
                    </div>
                )}
            </div>

            {!isEmployee && tab === 'logs' && !loading && (
                <div className="space-y-6">
                    <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                        <StatCard title="Present/OT" value={logs.filter(l => ['present', 'early-exit', 'overtime'].includes(l.status)).length} icon="✅" color="green" />
                        <StatCard title="Late" value={logs.filter(l => l.status === 'late').length} icon="⏱️" color="yellow" />
                        <StatCard title="Half Day" value={logs.filter(l => l.status === 'half-day').length} icon="🌗" color="orange" />
                        <StatCard title="Absent" value={logs.filter(l => l.status === 'absent').length} icon="❌" color="red" />
                        <StatCard title="Pending" value={pending.length} icon="⏳" color="blue" />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                        <div className="card p-4 border-l-4 border-yellow-400">
                            <h4 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2">Late Arrivals</h4>
                            <div className="space-y-2 max-h-[120px] overflow-y-auto">
                                {logs.filter(l => l.status === 'late').length === 0 ? <p className="text-xs text-gray-400 italic">No late arrivals today</p> :
                                    logs.filter(l => l.status === 'late').map((l, i) => (
                                        <div key={i} className="flex justify-between text-xs">
                                            <span className="font-medium">{l.employee?.userId?.name}</span>
                                            <span className="text-yellow-600 font-bold">{new Date(l.checkIn).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                        </div>
                                    ))
                                }
                            </div>
                        </div>
                        <div className="card p-4 border-l-4 border-orange-400">
                            <h4 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2">Early Exits</h4>
                            <div className="space-y-2 max-h-[120px] overflow-y-auto">
                                {logs.filter(l => l.status === 'early-exit').length === 0 ? <p className="text-xs text-gray-400 italic">No early exits today</p> :
                                    logs.filter(l => l.status === 'early-exit').map((l, i) => (
                                        <div key={i} className="flex justify-between text-xs">
                                            <span className="font-medium">{l.employee?.userId?.name}</span>
                                            <span className="text-orange-600 font-bold">{new Date(l.checkOut).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                        </div>
                                    ))
                                }
                            </div>
                        </div>
                        <div className="card p-4 border-l-4 border-purple-400">
                            <h4 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2">Overtime</h4>
                            <div className="space-y-2 max-h-[120px] overflow-y-auto">
                                {logs.filter(l => l.status === 'overtime').length === 0 ? <p className="text-xs text-gray-400 italic">No overtime logged</p> :
                                    logs.filter(l => l.status === 'overtime').map((l, i) => (
                                        <div key={i} className="flex justify-between text-xs">
                                            <span className="font-medium">{l.employee?.userId?.name}</span>
                                            <span className="text-purple-600 font-bold">+{l.overtimeHours.toFixed(1)}h</span>
                                        </div>
                                    ))
                                }
                            </div>
                        </div>
                        <div className="card p-4 border-l-4 border-red-400">
                            <h4 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2">Unaccounted/Absent</h4>
                            <div className="space-y-2 max-h-[120px] overflow-y-auto">
                                {logs.filter(l => l.status === 'absent').length === 0 ? <p className="text-xs text-gray-400 italic">All accounted for</p> :
                                    logs.filter(l => l.status === 'absent').map((l, i) => (
                                        <div key={i} className="flex justify-between text-xs">
                                            <span className="font-medium">{l.employee?.userId?.name}</span>
                                            <span className="text-red-500 font-bold">ABSENT</span>
                                        </div>
                                    ))
                                }
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {loading ? <SkeletonTable /> : (
                <>
                    {tab === 'logs' && <DataTable columns={logColumns} data={logs} />}
                    {tab === 'pending' && <DataTable columns={pendingColumns} data={pending} emptyMessage="No pending corrections" />}
                    {tab === 'report' && reportData && (
                        <div className="space-y-6 animate-in fade-in duration-500">
                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                                <div className="lg:col-span-2 grid grid-cols-2 md:grid-cols-3 gap-3">
                                    <div className="bg-white dark:bg-gray-900/50 p-4 rounded-xl border border-gray-100 dark:border-gray-800 text-center">
                                        <p className="text-xs text-gray-500 font-medium uppercase mb-1">Working Days</p>
                                        <p className="text-xl font-bold text-gray-900 dark:text-white">{reportData.workingDays}</p>
                                    </div>
                                    <div className="bg-white dark:bg-gray-900/50 p-4 rounded-xl border border-gray-100 dark:border-gray-800 text-center">
                                        <p className="text-xs text-gray-500 font-medium uppercase mb-1">Present</p>
                                        <p className="text-xl font-bold text-green-600">{reportData.present}</p>
                                    </div>
                                    <div className="bg-white dark:bg-gray-900/50 p-4 rounded-xl border border-gray-100 dark:border-gray-800 text-center">
                                        <p className="text-xs text-gray-500 font-medium uppercase mb-1">Absent</p>
                                        <p className="text-xl font-bold text-red-600">{reportData.absent}</p>
                                    </div>
                                    <div className="bg-white dark:bg-gray-900/50 p-4 rounded-xl border border-gray-100 dark:border-gray-800 text-center">
                                        <p className="text-xs text-gray-500 font-medium uppercase mb-1">Late/Early</p>
                                        <p className="text-xl font-bold text-yellow-600">{reportData.late + reportData.earlyExit}</p>
                                    </div>
                                    <div className="bg-white dark:bg-gray-900/50 p-4 rounded-xl border border-gray-100 dark:border-gray-800 text-center">
                                        <p className="text-xs text-gray-500 font-medium uppercase mb-1">Holidays</p>
                                        <p className="text-xl font-bold text-blue-600">{reportData.holidays}</p>
                                    </div>
                                    <div className="bg-white dark:bg-gray-900/50 p-4 rounded-xl border border-gray-100 dark:border-gray-800 text-center">
                                        <p className="text-xs text-gray-500 font-medium uppercase mb-1">Weekly Offs</p>
                                        <p className="text-xl font-bold text-purple-600">{reportData.weeklyOffs}</p>
                                    </div>
                                </div>
                                <div className="card p-4 flex flex-col items-center justify-center min-h-[250px]">
                                    <h4 className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-4 self-start">Status Distribution</h4>
                                    <div className="w-full h-full max-h-[200px]">
                                        <Bar 
                                            options={{ 
                                                responsive: true, 
                                                maintainAspectRatio: false,
                                                plugins: { legend: { display: false } },
                                                scales: { y: { beginAtZero: true, grid: { display: false }, ticks: { stepSize: 1 } }, x: { grid: { display: false } } }
                                            }} 
                                            data={{
                                                labels: ['Present', 'Late', 'Absent', 'Half Day', 'OT'],
                                                datasets: [{
                                                    label: 'Days',
                                                    data: [reportData.present, reportData.late, reportData.absent, reportData.halfDay, reportData.overtime],
                                                    backgroundColor: ['#10b981', '#f59e0b', '#ef4444', '#f97316', '#8b5cf6'],
                                                    borderRadius: 6
                                                }]
                                            }} 
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="bg-white dark:bg-gray-900/50 rounded-2xl border border-gray-100 dark:border-gray-800 overflow-hidden shadow-sm">
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left border-collapse">
                                        <thead>
                                            <tr className="bg-gray-50 dark:bg-gray-800/50 text-xs font-bold text-gray-500 uppercase">
                                                <th className="px-6 py-4">Date</th>
                                                <th className="px-6 py-4">In / Out</th>
                                                <th className="px-6 py-4">Status</th>
                                                <th className="px-6 py-4">Hours</th>
                                                <th className="px-6 py-4">OT</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                                            {reportData.logs.map((log, i) => (
                                                <tr key={i} className={`hover:bg-gray-50/50 dark:hover:bg-white/5 transition-colors ${log.status === 'absent' ? 'bg-red-50/20' : ''}`}>
                                                    <td className="px-6 py-4">
                                                        <div className="flex flex-col">
                                                            <span className="text-sm font-semibold text-gray-900 dark:text-white">{new Date(log.date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</span>
                                                            <span className="text-[10px] text-gray-400 font-medium uppercase">{new Date(log.date).toLocaleDateString(undefined, { weekday: 'short' })}</span>
                                                        </div>
                                                    </td>
                                                    <td className="px-6 py-4">
                                                        {log.checkIn ? (
                                                            <div className="flex items-center gap-2 text-xs">
                                                                <span className="text-gray-900 dark:text-gray-200 font-mono">{new Date(log.checkIn).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                                                <span className="text-gray-400">→</span>
                                                                <span className="text-gray-900 dark:text-gray-200 font-mono">{log.checkOut ? new Date(log.checkOut).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '--:--'}</span>
                                                            </div>
                                                        ) : <span className="text-xs text-gray-400 font-medium">--:--</span>}
                                                    </td>
                                                    <td className="px-6 py-4">
                                                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                                            log.status === 'present' ? 'bg-green-100 text-green-700' :
                                                            log.status === 'absent' ? 'bg-red-100 text-red-700' :
                                                            log.status === 'holiday' ? 'bg-blue-100 text-blue-700' :
                                                            log.status === 'weekly-off' ? 'bg-purple-100 text-purple-700' :
                                                            log.status === 'late' ? 'bg-yellow-100 text-yellow-700' :
                                                            'bg-gray-100 text-gray-600'
                                                        }`}>
                                                            {log.status}
                                                        </span>
                                                    </td>
                                                    <td className="px-6 py-4 text-sm font-medium text-gray-700 dark:text-gray-300">
                                                        {log.totalHours ? `${log.totalHours.toFixed(1)}h` : '-'}
                                                    </td>
                                                    <td className="px-6 py-4 text-sm font-medium text-blue-600">
                                                        {log.overtimeHours ? `+${log.overtimeHours.toFixed(1)}h` : '-'}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    )}
                </>
            )}

            <Modal isOpen={correctionModal.isOpen} onClose={() => setCorrectionModal({ isOpen: false, logId: null, data: { reason: '', correctedCheckIn: '', correctedCheckOut: '' } })} title="Request Attendance Correction">
                <form onSubmit={submitCorrectionRequest} className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium mb-1">Reason for request *</label>
                        <textarea value={correctionModal.data.reason} onChange={e => setCorrectionModal(prev => ({ ...prev, data: { ...prev.data, reason: e.target.value } }))} className="input-field min-h-[100px]" required placeholder="E.g. Forgot to punch out, Device was offline..."></textarea>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium mb-1">Corrected Check In</label>
                            <input type="datetime-local" value={correctionModal.data.correctedCheckIn} onChange={e => setCorrectionModal(prev => ({ ...prev, data: { ...prev.data, correctedCheckIn: e.target.value } }))} className="input-field" />
                        </div>
                        <div>
                            <label className="block text-sm font-medium mb-1">Corrected Check Out</label>
                            <input type="datetime-local" value={correctionModal.data.correctedCheckOut} onChange={e => setCorrectionModal(prev => ({ ...prev, data: { ...prev.data, correctedCheckOut: e.target.value } }))} className="input-field" />
                        </div>
                    </div>
                    <div className="flex gap-3 justify-end pt-4">
                        <button type="button" onClick={() => setCorrectionModal({ isOpen: false, logId: null, data: { reason: '', correctedCheckIn: '', correctedCheckOut: '' } })} className="btn-secondary">Cancel</button>
                        <button type="submit" className="btn-primary">Submit Request</button>
                    </div>
                </form>
            </Modal>
        </div>
    );
}
