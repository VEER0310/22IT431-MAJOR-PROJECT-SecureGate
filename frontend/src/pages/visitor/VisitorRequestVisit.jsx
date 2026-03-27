import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api from '../../services/api';
import toast from 'react-hot-toast';

export default function VisitorRequestVisit() {
    const [hosts, setHosts] = useState([]);
    const [zones, setZones] = useState([]);
    const [search, setSearch] = useState('');
    const [form, setForm] = useState({ hostId: '', purpose: '', scheduledIn: '', scheduledOut: '', zones: [], notes: '' });
    const [result, setResult] = useState(null);
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();

    useEffect(() => { fetchData(); }, []);

    const fetchData = async () => {
        try {
            const [h, z] = await Promise.all([api.get('/visitor/hosts'), api.get('/visitor/zones')]);
            setHosts(h.data); setZones(z.data);
        } catch (e) { toast.error('Failed to load data'); }
    };

    const filteredHosts = hosts.filter(h => !search || h.name.toLowerCase().includes(search.toLowerCase()) || h.department.toLowerCase().includes(search.toLowerCase()));

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.hostId) return toast.error('Please select a host');
        setLoading(true);
        try {
            const { data } = await api.post('/visitor/visits', form);
            setResult(data);
            toast.success('Visit request submitted!');
        } catch (error) { toast.error(error.response?.data?.message || 'Failed to submit'); }
        finally { setLoading(false); }
    };

    if (result) {
        return (
            <div className="min-h-screen bg-gray-950 flex items-center justify-center p-4">
                <div className="max-w-md w-full bg-gray-900/70 border border-gray-800 rounded-2xl p-8 text-center space-y-4">
                    <div className="text-6xl">✅</div>
                    <h2 className="text-2xl font-bold text-white">Visit Request Submitted!</h2>
                    <p className="text-gray-400">Your host will be notified and can approve your visit.</p>
                    <div className="bg-blue-900/30 border border-blue-700 rounded-lg p-4">
                        <p className="text-blue-300 text-sm mb-1">Your Check-in OTP</p>
                        <p className="text-4xl font-mono font-bold text-white">{result.otp}</p>
                        <p className="text-xs text-blue-400 mt-2">Show this to reception or use for self check-in</p>
                    </div>
                    <div className="bg-gray-800 rounded-lg p-3">
                        <p className="text-gray-400 text-xs">QR Code String</p>
                        <p className="text-white font-mono text-sm break-all">{result.qrCode}</p>
                    </div>
                    <div className="flex gap-3 justify-center pt-2">
                        <Link to="/visitor/visits" className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm transition">View My Visits</Link>
                        <Link to="/visitor/dashboard" className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded-lg text-sm transition">Dashboard</Link>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gray-950">
            <div className="bg-gray-900/80 border-b border-gray-800 px-6 py-4">
                <div className="max-w-4xl mx-auto flex items-center gap-4">
                    <Link to="/visitor/dashboard" className="text-gray-400 hover:text-white transition">← Back</Link>
                    <h1 className="text-xl font-bold text-white">Request a Visit</h1>
                </div>
            </div>

            <form onSubmit={handleSubmit} className="max-w-4xl mx-auto p-6 space-y-6">
                {/* Host Selection */}
                <div className="bg-gray-900/70 border border-gray-800 rounded-xl p-6">
                    <h2 className="text-lg font-semibold text-white mb-4">1. Select Host</h2>
                    <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name or department..."
                        className="w-full bg-gray-800/60 border border-gray-700 rounded-lg px-4 py-2.5 text-white placeholder-gray-500 focus:ring-2 focus:ring-blue-500 outline-none mb-4" />
                    <div className="max-h-60 overflow-y-auto space-y-2">
                        {filteredHosts.map(h => (
                            <div key={h.userId} onClick={() => setForm(p => ({ ...p, hostId: h.userId }))}
                                className={`p-3 rounded-lg cursor-pointer transition border ${form.hostId === h.userId ? 'border-blue-500 bg-blue-900/20' : 'border-gray-700 bg-gray-800/30 hover:border-gray-600'}`}>
                                <p className="text-white font-medium">{h.name}</p>
                                <p className="text-gray-400 text-sm">{h.department} · {h.designation || h.role}</p>
                            </div>
                        ))}
                        {filteredHosts.length === 0 && <p className="text-gray-500 text-center py-4">No hosts found</p>}
                    </div>
                </div>

                {/* Visit Details */}
                <div className="bg-gray-900/70 border border-gray-800 rounded-xl p-6">
                    <h2 className="text-lg font-semibold text-white mb-4">2. Visit Details</h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="col-span-2">
                            <label className="block text-sm text-gray-300 mb-1">Purpose *</label>
                            <input type="text" value={form.purpose} onChange={(e) => setForm(p => ({ ...p, purpose: e.target.value }))} required
                                className="w-full bg-gray-800/60 border border-gray-700 rounded-lg px-4 py-2.5 text-white placeholder-gray-500 focus:ring-2 focus:ring-blue-500 outline-none" placeholder="Business meeting, Interview, Delivery..." />
                        </div>
                        <div>
                            <label className="block text-sm text-gray-300 mb-1">Expected Arrival *</label>
                            <input type="datetime-local" value={form.scheduledIn} onChange={(e) => setForm(p => ({ ...p, scheduledIn: e.target.value }))} required
                                className="w-full bg-gray-800/60 border border-gray-700 rounded-lg px-4 py-2.5 text-white focus:ring-2 focus:ring-blue-500 outline-none" />
                        </div>
                        <div>
                            <label className="block text-sm text-gray-300 mb-1">Expected Departure *</label>
                            <input type="datetime-local" value={form.scheduledOut} onChange={(e) => setForm(p => ({ ...p, scheduledOut: e.target.value }))} required
                                className="w-full bg-gray-800/60 border border-gray-700 rounded-lg px-4 py-2.5 text-white focus:ring-2 focus:ring-blue-500 outline-none" />
                        </div>
                        <div>
                            <label className="block text-sm text-gray-300 mb-2">Preferred Access Zones</label>
                            <div className="grid grid-cols-2 gap-2 max-h-32 overflow-y-auto pr-2 custom-scrollbar">
                                {zones.map(z => (
                                    <label key={z._id} className={`flex items-center gap-2 p-2 rounded-lg border cursor-pointer transition ${form.zones.includes(z._id) ? 'border-blue-500 bg-blue-900/20' : 'border-gray-700 bg-gray-800/40 hover:border-gray-600'}`}>
                                        <input 
                                            type="checkbox" 
                                            className="hidden" 
                                            checked={form.zones.includes(z._id)}
                                            onChange={(e) => {
                                                const newZones = e.target.checked 
                                                    ? [...form.zones, z._id]
                                                    : form.zones.filter(id => id !== z._id);
                                                setForm(p => ({ ...p, zones: newZones }));
                                            }}
                                        />
                                        <span className={`w-3 h-3 rounded-full ${form.zones.includes(z._id) ? 'bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.6)]' : 'bg-gray-600'}`}></span>
                                        <span className="text-xs text-gray-200 truncate">{z.name}</span>
                                    </label>
                                ))}
                            </div>
                        </div>
                        <div className="col-span-2">
                            <label className="block text-sm text-gray-300 mb-1">Additional Notes</label>
                            <textarea value={form.notes} onChange={(e) => setForm(p => ({ ...p, notes: e.target.value }))} rows={3}
                                className="w-full bg-gray-800/60 border border-gray-700 rounded-lg px-4 py-2.5 text-white placeholder-gray-500 focus:ring-2 focus:ring-blue-500 outline-none resize-none" placeholder="Any special requirements..." />
                        </div>
                    </div>
                </div>

                <button type="submit" disabled={loading || !form.hostId}
                    className="w-full bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white py-3 rounded-xl font-semibold transition-all disabled:opacity-50 shadow-lg shadow-blue-500/25">
                    {loading ? 'Submitting...' : 'Submit Visit Request'}
                </button>
            </form>
        </div>
    );
}
