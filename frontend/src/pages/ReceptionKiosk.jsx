import { useState, useEffect } from 'react';
import api from '../services/api';
import { useToast } from '../components/Toast';

export default function ReceptionKiosk() {
    const [step, setStep] = useState('search');
    const [phone, setPhone] = useState('');
    const [otp, setOtp] = useState('');
    const [visits, setVisits] = useState([]);
    const [selectedVisit, setSelectedVisit] = useState(null);
    const [insideVisitors, setInsideVisitors] = useState([]);
    const [loading, setLoading] = useState(false);
    const toast = useToast();

    useEffect(() => {
        const fetchInside = async () => {
            try { const { data } = await api.get('/visits/inside'); setInsideVisitors(data || []); } catch (e) { /* ignore */ }
        };
        fetchInside();
        const interval = setInterval(fetchInside, 15000);
        return () => clearInterval(interval);
    }, []);

    const searchVisitor = async () => {
        if (!phone) { toast.error('Enter phone number'); return; }
        setLoading(true);
        try {
            const { data } = await api.get(`/visits?status=scheduled`);
            const matching = (data.visits || []).filter(v => v.visitor?.phone?.includes(phone));
            setVisits(matching);
            if (matching.length === 0) toast.warning('No scheduled visits found');
            setStep('results');
        } catch (e) { toast.error('Search failed'); }
        finally { setLoading(false); }
    };

    const handleCheckIn = async (visit) => {
        setLoading(true);
        try {
            await api.put(`/visits/${visit._id}/checkin`);
            toast.success(`✅ ${visit.visitor?.name} checked in successfully!`);
            setSelectedVisit(visit);
            setStep('success');
        } catch (e) { toast.error(e.response?.data?.message || 'Check-in failed'); }
        finally { setLoading(false); }
    };

    const handleCheckOut = async (visitId) => {
        try {
            await api.put(`/visits/${visitId}/checkout`);
            toast.success('Visitor checked out');
            setInsideVisitors(prev => prev.filter(v => v._id !== visitId));
        } catch (e) { toast.error('Checkout failed'); }
    };

    const reset = () => { setStep('search'); setPhone(''); setOtp(''); setVisits([]); setSelectedVisit(null); };

    return (
        <div className="min-h-screen bg-gradient-to-br from-gray-900 via-blue-950 to-indigo-950 text-white p-6">
            <div className="max-w-4xl mx-auto">
                <div className="text-center mb-8">
                    <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-4xl font-bold mx-auto mb-4 shadow-2xl">S</div>
                    <h1 className="text-4xl font-bold">SecureGate Reception</h1>
                    <p className="text-gray-400 mt-2 text-lg">Visitor Check-in / Check-out Kiosk</p>
                </div>

                {step === 'search' && (
                    <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-3xl p-10 text-center space-y-8">
                        <h2 className="text-2xl font-semibold">🔍 Visitor Lookup</h2>
                        <input value={phone} onChange={e => setPhone(e.target.value)} placeholder="Enter visitor phone number"
                            className="w-full max-w-md mx-auto block px-6 py-4 text-xl rounded-2xl bg-white/10 border border-white/20 text-white placeholder-gray-400 text-center focus:ring-2 focus:ring-blue-500 outline-none" />
                        <button onClick={searchVisitor} disabled={loading}
                            className="px-10 py-4 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-2xl text-xl font-semibold shadow-xl hover:from-blue-700 hover:to-indigo-700 transition-all disabled:opacity-50">
                            {loading ? 'Searching...' : 'Search'}
                        </button>
                    </div>
                )}

                {step === 'results' && (
                    <div className="space-y-6">
                        <div className="flex justify-between items-center">
                            <h2 className="text-2xl font-semibold">Scheduled Visits</h2>
                            <button onClick={reset} className="text-gray-400 hover:text-white">← Back</button>
                        </div>
                        {visits.length === 0 ? (
                            <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-3xl p-10 text-center">
                                <p className="text-xl text-gray-400">No scheduled visits found for this phone number</p>
                                <button onClick={reset} className="mt-4 btn-primary text-lg px-8 py-3">Try Again</button>
                            </div>
                        ) : visits.map(v => (
                            <div key={v._id} className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-6 flex items-center justify-between">
                                <div>
                                    <p className="text-xl font-semibold">{v.visitor?.name}</p>
                                    <p className="text-gray-400">Host: {v.host?.name} | Purpose: {v.purpose}</p>
                                    <p className="text-gray-500 text-sm">Expected: {new Date(v.scheduledIn).toLocaleString()}</p>
                                    <p className="text-gray-500 text-sm font-mono">OTP: {v.otp}</p>
                                </div>
                                <button onClick={() => handleCheckIn(v)} disabled={loading}
                                    className="px-8 py-4 bg-gradient-to-r from-emerald-500 to-green-600 rounded-2xl text-xl font-semibold shadow-xl hover:from-emerald-600 hover:to-green-700 transition-all">
                                    ✅ Check In
                                </button>
                            </div>
                        ))}
                    </div>
                )}

                {step === 'success' && (
                    <div className="bg-white/5 backdrop-blur-xl border border-emerald-500/30 rounded-3xl p-10 text-center space-y-6">
                        <div className="text-8xl">✅</div>
                        <h2 className="text-3xl font-bold text-emerald-400">Check-in Successful!</h2>
                        <p className="text-xl text-gray-300">{selectedVisit?.visitor?.name} has been checked in</p>
                        <p className="text-gray-400">Host {selectedVisit?.host?.name} has been notified</p>
                        <p className="text-gray-500 font-mono">QR: {selectedVisit?.qrCode}</p>
                        <button onClick={reset} className="px-10 py-4 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-2xl text-xl font-semibold shadow-xl">
                            Next Visitor
                        </button>
                    </div>
                )}

                <div className="mt-10">
                    <h3 className="text-xl font-semibold mb-4">Currently Inside ({insideVisitors.length})</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {insideVisitors.map(v => (
                            <div key={v._id} className={`bg-white/5 backdrop-blur-xl border rounded-xl p-4 flex items-center justify-between
                ${v.status === 'overstayed' ? 'border-red-500/50 bg-red-900/10' : 'border-white/10'}`}>
                                <div>
                                    <p className="font-medium">{v.visitor?.name}</p>
                                    <p className="text-sm text-gray-400">Host: {v.host?.name}</p>
                                    {v.status === 'overstayed' && <span className="text-xs bg-red-500 px-2 py-0.5 rounded-full">OVERSTAYED</span>}
                                </div>
                                <button onClick={() => handleCheckOut(v._id)}
                                    className="px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-xl font-medium hover:from-blue-700 hover:to-indigo-700 transition-all">
                                    Check Out
                                </button>
                            </div>
                        ))}
                        {insideVisitors.length === 0 && <p className="text-gray-500 col-span-2 text-center py-4">No visitors currently inside</p>}
                    </div>
                </div>
            </div>
        </div>
    );
}
