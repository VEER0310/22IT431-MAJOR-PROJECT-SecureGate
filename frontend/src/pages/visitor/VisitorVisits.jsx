import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import toast from 'react-hot-toast';

const statusColors = {
    'scheduled': 'bg-blue-900/30 text-blue-300 border-blue-700',
    'approved': 'bg-green-900/30 text-green-300 border-green-700',
    'checked-in': 'bg-emerald-900/30 text-emerald-300 border-emerald-700',
    'completed': 'bg-gray-800/50 text-gray-300 border-gray-700',
    'rejected': 'bg-red-900/30 text-red-300 border-red-700',
    'cancelled': 'bg-gray-800/50 text-gray-500 border-gray-700',
    'overstayed': 'bg-amber-900/30 text-amber-300 border-amber-700',
};

export default function VisitorVisits() {
    const [visits, setVisits] = useState([]);
    const [filter, setFilter] = useState('');
    const [loading, setLoading] = useState(true);

    useEffect(() => { fetchVisits(); }, [filter]);

    const fetchVisits = async () => {
        try { const { data } = await api.get(`/visitor/visits${filter ? `?status=${filter}` : ''}`); setVisits(data.visits || []); }
        catch (e) { toast.error('Failed to load visits'); }
        finally { setLoading(false); }
    };

    return (
        <div className="min-h-screen bg-gray-950">
            <div className="bg-gray-900/80 border-b border-gray-800 px-6 py-4">
                <div className="max-w-5xl mx-auto flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <Link to="/visitor/dashboard" className="text-gray-400 hover:text-white transition">← Back</Link>
                        <h1 className="text-xl font-bold text-white">My Visits</h1>
                    </div>
                    <Link to="/visitor/request-visit" className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm transition">+ New Request</Link>
                </div>
            </div>

            <div className="max-w-5xl mx-auto p-6 space-y-4">
                <div className="flex gap-2 flex-wrap">
                    {['', 'scheduled', 'approved', 'checked-in', 'completed', 'rejected', 'overstayed'].map(s => (
                        <button key={s} onClick={() => setFilter(s)}
                            className={`px-3 py-1.5 rounded-lg text-sm transition ${filter === s ? 'bg-blue-600 text-white' : 'bg-gray-800 text-gray-400 hover:text-white'}`}>
                            {s || 'All'}
                        </button>
                    ))}
                </div>

                {loading ? <div className="text-center py-12"><div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto" /></div> :
                    visits.length === 0 ? <p className="text-gray-500 text-center py-12">No visits found</p> :
                        <div className="space-y-3">
                            {visits.map(v => (
                                <Link key={v._id} to={`/visitor/visits/${v._id}`} className="block bg-gray-900/70 border border-gray-800 rounded-xl p-4 hover:border-gray-700 transition">
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <p className="text-white font-medium">{v?.purpose}</p>
                                            <p className="text-gray-400 text-sm">Host: {v?.host?.name || 'N/A'} · {v?.zones?.length > 0 ? v?.zones?.map(z => z.name).join(', ') : (v?.zone?.name || 'General')}</p>
                                            <p className="text-gray-500 text-xs mt-1">{v?.scheduledIn ? new Date(v.scheduledIn).toLocaleString() : 'N/A'} → {v?.scheduledOut ? new Date(v.scheduledOut).toLocaleString() : 'N/A'}</p>
                                        </div>
                                        <span className={`px-3 py-1 rounded-full text-xs font-medium border ${statusColors[v.status] || 'bg-gray-800 text-gray-400'}`}>{v.status}</span>
                                    </div>
                                </Link>
                            ))}
                        </div>
                }
            </div>
        </div>
    );
}
