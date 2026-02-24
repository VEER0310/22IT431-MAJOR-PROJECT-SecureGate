import { useState, useEffect } from 'react';
import api from '../services/api';
import DataTable from '../components/DataTable';
import { SkeletonTable } from '../components/Skeleton';
import { useToast } from '../components/Toast';

export default function Attendance() {
    const [logs, setLogs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [pending, setPending] = useState([]);
    const [tab, setTab] = useState('logs');
    const [dateFilter, setDateFilter] = useState('');
    const toast = useToast();

    useEffect(() => {
        const fetch = async () => {
            try {
                const filter = dateFilter ? `?date=${dateFilter}` : '';
                const [logsRes, pendingRes] = await Promise.all([
                    api.get(`/attendance${filter}`),
                    api.get('/attendance/corrections/pending').catch(() => ({ data: [] }))
                ]);
                setLogs(logsRes.data.logs || []);
                setPending(pendingRes.data || []);
            } catch (e) { toast.error('Failed'); } finally { setLoading(false); }
        };
        fetch();
    }, [dateFilter]);

    const handleApproval = async (id, approved) => {
        try {
            await api.post('/attendance/corrections/approve', { attendanceId: id, approved });
            toast.success(`Correction ${approved ? 'approved' : 'rejected'}`);
            setDateFilter(d => d); // trigger re-fetch
        } catch (e) { toast.error('Failed'); }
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
        { header: 'Correction', render: r => r.correctionRequested ? (r.correctionApproved ? '✅ Approved' : '⏳ Pending') : '-' }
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
                    <button onClick={() => setTab('logs')} className={`px-4 py-2 rounded-lg text-sm font-medium ${tab === 'logs' ? 'bg-blue-600 text-white' : 'bg-gray-200 dark:bg-gray-800 text-gray-600 dark:text-gray-400'}`}>Logs</button>
                    <button onClick={() => setTab('pending')} className={`px-4 py-2 rounded-lg text-sm font-medium ${tab === 'pending' ? 'bg-blue-600 text-white' : 'bg-gray-200 dark:bg-gray-800 text-gray-600 dark:text-gray-400'}`}>Corrections ({pending.length})</button>
                </div>
                {tab === 'logs' && <input type="date" value={dateFilter} onChange={e => setDateFilter(e.target.value)} className="input-field max-w-xs" />}
            </div>
            {loading ? <SkeletonTable /> : tab === 'logs' ? <DataTable columns={logColumns} data={logs} /> : <DataTable columns={pendingColumns} data={pending} emptyMessage="No pending corrections" />}
        </div>
    );
}
