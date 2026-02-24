import { useState, useEffect } from 'react';
import api from '../services/api';
import DataTable from '../components/DataTable';
import { SkeletonTable } from '../components/Skeleton';

export default function AuditLogs() {
    const [logs, setLogs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filters, setFilters] = useState({ action: '', from: '', to: '' });

    useEffect(() => {
        const fetch = async () => {
            try {
                const params = new URLSearchParams();
                if (filters.action) params.set('action', filters.action);
                if (filters.from) params.set('from', filters.from);
                if (filters.to) params.set('to', filters.to);
                const { data } = await api.get(`/audit?${params}`);
                setLogs(data.logs || []);
            } catch (e) { /* ignore */ } finally { setLoading(false); }
        };
        fetch();
    }, [filters]);

    const columns = [
        { header: 'Time', render: r => new Date(r.timestamp).toLocaleString() },
        { header: 'Actor', render: r => r.actor?.name || r.actorName || 'System' },
        { header: 'Action', render: r => <span className="px-2 py-1 rounded-full text-xs font-medium bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300">{r.action}</span> },
        { header: 'Target', accessor: 'target' },
        { header: 'Details', render: r => <span className="text-xs text-gray-400 max-w-xs truncate block">{typeof r.details === 'object' ? JSON.stringify(r.details) : r.details || '-'}</span> },
        { header: 'IP', render: r => r.ip || '-' }
    ];

    return (
        <div className="space-y-6">
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Audit Logs</h1>
            <div className="flex gap-4 flex-wrap">
                <input type="text" placeholder="Filter by action..." value={filters.action} onChange={e => setFilters({ ...filters, action: e.target.value })} className="input-field max-w-xs" />
                <input type="date" value={filters.from} onChange={e => setFilters({ ...filters, from: e.target.value })} className="input-field w-36" />
                <input type="date" value={filters.to} onChange={e => setFilters({ ...filters, to: e.target.value })} className="input-field w-36" />
            </div>
            {loading ? <SkeletonTable rows={10} /> : <DataTable columns={columns} data={logs} emptyMessage="No audit logs found" />}
        </div>
    );
}
