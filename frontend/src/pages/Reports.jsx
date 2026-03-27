import { useState, useEffect } from 'react';
import api from '../services/api';
import { useToast } from '../components/Toast';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, ArcElement, Title, Tooltip, Legend } from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Title, Tooltip, Legend);

export default function Reports() {
    const [tab, setTab] = useState('attendance');
    const [dateFrom, setDateFrom] = useState('');
    const [dateTo, setDateTo] = useState('');
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(false);
    const toast = useToast();

    const fetchReport = async () => {
        setLoading(true);
        try {
            const params = `?from=${dateFrom}&to=${dateTo}`;
            const url = tab === 'attendance' ? `/reports/attendance${params}` : tab === 'visitors' ? `/reports/visitors${params}` : `/reports/access${params}`;
            const { data } = await api.get(url);
            setData(data || []);
        } catch (e) { toast.error('Failed to load report'); }
        finally { setLoading(false); }
    };

    const handleExport = async () => {
        try {
            const response = await api.get(`/reports/export?type=${tab}&from=${dateFrom}&to=${dateTo}`, { responseType: 'blob' });
            const url = window.URL.createObjectURL(new Blob([response.data]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', `${tab}_report.csv`);
            document.body.appendChild(link);
            link.click();
            link.remove();
            toast.success('CSV exported');
        } catch (e) { toast.error('Export failed'); }
    };

    const statusCounts = data.reduce((acc, item) => {
        const status = item.status || item.eventType || 'unknown';
        acc[status] = (acc[status] || 0) + 1;
        return acc;
    }, {});

    const dateCounts = data.reduce((acc, item) => {
        const dateStr = new Date(item.date || item.scheduledIn || item.timestamp).toLocaleDateString();
        acc[dateStr] = (acc[dateStr] || 0) + 1;
        return acc;
    }, {});

    const chartData = {
        labels: Object.keys(statusCounts),
        datasets: [{ data: Object.values(statusCounts), backgroundColor: ['#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#3b82f6', '#f97316', '#ec4899'], borderWidth: 0 }]
    };

    const barData = {
        labels: Object.keys(dateCounts).sort((a, b) => new Date(a) - new Date(b)),
        datasets: [{ label: 'Volume', data: Object.keys(dateCounts).sort((a, b) => new Date(a) - new Date(b)).map(k => dateCounts[k]), backgroundColor: '#3b82f6', borderRadius: 4 }]
    };

    return (
        <div className="space-y-6">
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Reports & Analytics</h1>
            <div className="flex flex-wrap gap-4 items-end">
                <div className="flex gap-2">
                    {['attendance', 'visitors', 'access'].map(t => (
                        <button key={t} onClick={() => { setTab(t); setData([]); }} className={`px-4 py-2 rounded-lg text-sm font-medium capitalize ${tab === t ? 'bg-blue-600 text-white' : 'bg-gray-200 dark:bg-gray-800 text-gray-600 dark:text-gray-400'}`}>{t}</button>
                    ))}
                </div>
                <div className="flex gap-2 items-center">
                    <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} className="input-field w-36" />
                    <span className="text-gray-400">to</span>
                    <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} className="input-field w-36" />
                    <button onClick={fetchReport} className="btn-primary" disabled={loading}>{loading ? 'Loading...' : 'Generate'}</button>
                    {data.length > 0 && (
                        <>
                            <button onClick={handleExport} className="btn-secondary flex items-center gap-1">📥 CSV</button>
                            <button onClick={() => window.print()} className="btn-secondary flex items-center gap-1">🖨️ Print PDF</button>
                        </>
                    )}
                </div>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2">
                    <div className="card p-4">
                        <h3 className="font-semibold mb-4">Results ({data.length} records)</h3>
                        {data.length === 0 ? <p className="text-gray-400 text-center py-8">Select date range and generate report</p> :
                            <div className="overflow-x-auto max-h-96">
                                <table className="w-full text-sm">
                                    <thead><tr className="border-b border-gray-200 dark:border-gray-800">
                                        {tab === 'attendance' && <><th className="text-left p-2">Employee</th><th className="text-left p-2">Date</th><th className="text-left p-2">Status</th><th className="text-left p-2">Hours</th></>}
                                        {tab === 'visitors' && <><th className="text-left p-2">Visitor</th><th className="text-left p-2">Host</th><th className="text-left p-2">Date</th><th className="text-left p-2">Status</th></>}
                                        {tab === 'access' && <><th className="text-left p-2">Person</th><th className="text-left p-2">Zone</th><th className="text-left p-2">Type</th><th className="text-left p-2">Time</th></>}
                                    </tr></thead>
                                    <tbody>
                                        {data.slice(0, 100).map((item, i) => (
                                            <tr key={i} className="border-b border-gray-100 dark:border-gray-800">
                                                {tab === 'attendance' && <><td className="p-2">{item.employee?.userId?.name || '-'}</td><td className="p-2">{item.date ? new Date(item.date).toLocaleDateString() : '-'}</td><td className="p-2">{item.status}</td><td className="p-2">{item.totalHours?.toFixed(1)}</td></>}
                                                {tab === 'visitors' && <><td className="p-2">{item.visitor?.name || '-'}</td><td className="p-2">{item.host?.name || '-'}</td><td className="p-2">{item.scheduledIn ? new Date(item.scheduledIn).toLocaleDateString() : '-'}</td><td className="p-2">{item.status}</td></>}
                                                {tab === 'access' && <><td className="p-2">{item.userId?.name || item.visitorId?.name || '-'}</td><td className="p-2">{item.zone?.name || '-'}</td><td className="p-2">{item.eventType}</td><td className="p-2">{new Date(item.timestamp).toLocaleString()}</td></>}
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>}
                    </div>
                </div>
                <div>
                    <div className="card p-4 mb-6">
                        <h3 className="font-semibold mb-4">Status Distribution</h3>
                        {Object.keys(statusCounts).length > 0 ? <Doughnut data={chartData} options={{ plugins: { legend: { position: 'bottom', labels: { color: '#9ca3af' } } }, cutout: '60%' }} /> : <p className="text-gray-400 text-center py-8">No data</p>}
                    </div>
                    <div className="card p-4">
                        <h3 className="font-semibold mb-4">Volume Over Time</h3>
                        {Object.keys(dateCounts).length > 0 ? <Bar data={barData} options={{ plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } }} /> : <p className="text-gray-400 text-center py-8">No data</p>}
                    </div>
                </div>
            </div>
        </div>
    );
}
