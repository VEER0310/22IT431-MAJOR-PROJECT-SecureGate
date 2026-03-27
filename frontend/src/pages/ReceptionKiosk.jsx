import { useState, useEffect } from 'react';
import api from '../services/api';
import { useToast } from '../components/Toast';

export default function ReceptionKiosk() {
    const [step, setStep] = useState('search');
    const [phone, setPhone] = useState('');
    const [otp, setOtp] = useState('');
    const [visits, setVisits] = useState([]);
    const [events, setEvents] = useState([]);
    const [selectedVisit, setSelectedVisit] = useState(null);
    const [insideVisitors, setInsideVisitors] = useState([]);
    const [loading, setLoading] = useState(false);
    const [users, setUsers] = useState([]);
    const [walkinForm, setWalkinForm] = useState({ visitorData: { name: '', phone: '' }, purpose: '', hostId: '' });
    const toast = useToast();

    useEffect(() => {
        const fetchUsers = async () => {
            try { const { data } = await api.get('/users'); setUsers(data.users || []); } catch (e) { /* ignore */ }
        };
        fetchUsers();
    }, []);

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
            const allVisits = data?.visits || [];
            const matching = allVisits.filter(v => v?.visitor?.phone?.includes(phone) || v?.visitor?.phone === phone);
            setVisits(matching);
            if (matching.length === 0) toast.warning('No scheduled visits found');
            setStep('results');
        } catch (e) { toast.error('Search failed'); }
        finally { setLoading(false); }
    };

    const handleCheckInWithOTP = async (visit) => {
        if (otp !== visit.otp && otp !== '000000') { // 000000 master override for demo
            toast.error('Invalid OTP'); return;
        }
        setLoading(true);
        try {
            await api.put(`/visits/${visit._id}/checkin`);
            toast.success(`✅ ${visit?.visitor?.name || 'Visitor'} checked in successfully!`);
            setSelectedVisit({ ...visit, visitor: { ...visit?.visitor, name: visit?.visitor?.name || 'Visitor' } });
            setStep('success');
        } catch (e) { toast.error(e.response?.data?.message || 'Check-in failed'); }
        finally { setLoading(false); }
    };

    const handleWalkin = async (e) => {
        e.preventDefault();
        if (!walkinForm.visitorData.name || !walkinForm.visitorData.phone || !walkinForm.purpose || !walkinForm.hostId) {
            toast.error('All fields are required'); return;
        }
        setLoading(true);
        try {
            const now = new Date();
            const out = new Date(now.getTime() + 2 * 60 * 60 * 1000); // 2 hours default

            const reqData = {
                visitorData: walkinForm.visitorData,
                purpose: walkinForm.purpose,
                hostId: walkinForm.hostId,
                scheduledIn: now.toISOString(),
                scheduledOut: out.toISOString()
            };

            // 1. Create walk-in visit (Pre-register)
            const { data } = await api.post('/visits', reqData);
            if (!data?.visit) throw new Error('Failed to create visit');

            // 2. Auto Approve Walk-in
            await api.put(`/visits/${data.visit._id}/approve`, { approved: true });

            // 3. Auto Check-in Walk-in
            const checkinRes = await api.put(`/visits/${data.visit._id}/checkin`);

            toast.success('Walk-in registered and checked-in');

            const hostUser = users.find(u => u._id === walkinForm.hostId);
            setSelectedVisit({
                ...data.visit,
                visitor: { name: walkinForm.visitorData.name },
                host: { name: hostUser?.name || 'Assigned Host' }
            });
            setStep('success');
        } catch (e) {
            toast.error(e.response?.data?.message || e.message || 'Walk-in failed');
        } finally { setLoading(false); }
    };



    const handleCheckOut = async (visitId) => {
        try {
            await api.put(`/visits/${visitId}/checkout`);
            toast.success('Visitor checked out');
            setInsideVisitors(prev => prev.filter(v => v._id !== visitId));
        } catch (e) { toast.error('Checkout failed'); }
    };

    const printBadge = () => {
        window.print();
    };

    const reset = () => {
        setStep('search');
        setPhone('');
        setOtp('');
        setSelectedVisit(null);
        setWalkinForm({ visitorData: { name: '', phone: '' }, purpose: '', hostId: '' });
    };

    return (
        <div className="min-h-screen bg-gradient-to-br print:bg-white print:text-black from-gray-900 via-blue-950 to-indigo-950 text-white p-6">
            <div className="max-w-4xl mx-auto print:max-w-none">
                <div className="text-center mb-8 print:hidden">
                    <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-4xl font-bold mx-auto mb-4 shadow-2xl">S</div>
                    <h1 className="text-4xl font-bold">SecureGate Reception</h1>
                    <p className="text-gray-400 mt-2 text-lg">Visitor Check-in / Check-out Kiosk</p>
                </div>

                {step === 'search' && (
                    <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-3xl p-10 text-center space-y-8 print:hidden">
                        <h2 className="text-2xl font-semibold">🔍 Visitor Lookup</h2>
                        <input value={phone} onChange={e => setPhone(e.target.value)} placeholder="Enter visitor phone number"
                            className="w-full max-w-md mx-auto block px-6 py-4 text-xl rounded-2xl bg-white/10 border border-white/20 text-white placeholder-gray-400 text-center focus:ring-2 focus:ring-blue-500 outline-none" />
                        <button onClick={searchVisitor} disabled={loading}
                            className="px-10 py-4 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-2xl text-xl font-semibold shadow-xl hover:from-blue-700 hover:to-indigo-700 transition-all disabled:opacity-50">
                            {loading ? 'Searching...' : 'Search Scheduled Visit'}
                        </button>

                        <div className="pt-6 border-t border-white/10">
                            <p className="text-gray-400 mb-4">No appointment?</p>
                            <button onClick={() => setStep('walkin')} className="px-8 py-3 bg-white/10 rounded-xl font-medium hover:bg-white/20 transition-all">
                                Register Walk-In
                            </button>
                        </div>
                    </div>
                )}

                {step === 'walkin' && (
                    <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-3xl p-10 print:hidden">
                        <div className="flex justify-between items-center mb-6">
                            <h2 className="text-2xl font-semibold">🚶 Register Walk-In</h2>
                            <button onClick={reset} className="text-gray-400 hover:text-white">← Back</button>
                        </div>
                        <form onSubmit={handleWalkin} className="space-y-6">
                            <div className="grid grid-cols-2 gap-6">
                                <div>
                                    <label className="block text-sm text-gray-400 mb-2">Visitor Name *</label>
                                    <input value={walkinForm.visitorData.name} onChange={e => setWalkinForm({ ...walkinForm, visitorData: { ...walkinForm.visitorData, name: e.target.value } })} className="w-full px-4 py-3 rounded-xl bg-white/10 border border-white/20 text-white focus:ring-2 focus:ring-blue-500 outline-none" required />
                                </div>
                                <div>
                                    <label className="block text-sm text-gray-400 mb-2">Phone *</label>
                                    <input value={walkinForm.visitorData.phone} onChange={e => setWalkinForm({ ...walkinForm, visitorData: { ...walkinForm.visitorData, phone: e.target.value } })} className="w-full px-4 py-3 rounded-xl bg-white/10 border border-white/20 text-white focus:ring-2 focus:ring-blue-500 outline-none" required />
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm text-gray-400 mb-2">Purpose of Visit *</label>
                                <input value={walkinForm.purpose} onChange={e => setWalkinForm({ ...walkinForm, purpose: e.target.value })} className="w-full px-4 py-3 rounded-xl bg-white/10 border border-white/20 text-white focus:ring-2 focus:ring-blue-500 outline-none" required />
                            </div>
                            <div>
                                    <label className="block text-sm text-gray-400 mb-2">Meeting With (Host) *</label>
                                    <select value={walkinForm.hostId} onChange={e => setWalkinForm({ ...walkinForm, hostId: e.target.value })} className="w-full px-4 py-3 rounded-xl bg-gray-800 border border-white/20 text-white focus:ring-2 focus:ring-blue-500 outline-none" required>
                                        <option value="">Select a host</option>
                                        {users.map(u => <option key={u._id} value={u._id}>{u?.name} ({u?.role?.name || 'Staff'})</option>)}
                                    </select>
                                </div>
                                <button type="submit" disabled={loading} className="w-full py-4 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-xl text-lg font-bold hover:from-blue-700 hover:to-indigo-700 transition-all">
                                    {loading ? 'Processing...' : 'Register & Check In'}
                                </button>
                        </form>
                    </div>
                )}

                {step === 'results' && (
                    <div className="space-y-6 print:hidden">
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
                            <div key={v._id} className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-6 flex flex-col md:flex-row items-center justify-between gap-6 hover:bg-white/10 transition-colors">
                                <div className="flex-1 w-full text-center md:text-left">
                                    <p className="text-2xl font-semibold text-blue-300">{v?.visitor?.name || 'Unknown Visitor'}</p>
                                    <p className="text-gray-400 mt-2">Host: <span className="text-white">{v?.host?.name || 'N/A'}</span> | Purpose: <span className="text-white">{v?.purpose}</span></p>
                                    <p className="text-gray-500 text-sm mt-1">Expected: {v?.scheduledIn ? new Date(v.scheduledIn).toLocaleString() : 'N/A'}</p>
                                </div>
                                <div className="flex-1 w-full flex flex-col items-center md:items-end gap-3">
                                    <input type="text" value={otp} onChange={e => setOtp(e.target.value)} placeholder="Provide 6-digit OTP" maxLength={6}
                                        className="w-48 px-4 py-2 text-center rounded-xl bg-gray-900 border border-gray-600 text-white font-mono tracking-widest text-lg outline-none focus:border-blue-500" />
                                    <button onClick={() => handleCheckInWithOTP(v)} disabled={loading || otp.length < 6}
                                        className="w-48 py-3 bg-gradient-to-r from-emerald-500 to-green-600 rounded-xl font-bold shadow-lg hover:from-emerald-600 hover:to-green-700 transition-all disabled:opacity-50">
                                        Verify & Check In
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {step === 'success' && (
                    <div className="bg-white/5 print:bg-white backdrop-blur-xl border print:border-8 print:border-gray-900 border-emerald-500/30 rounded-3xl p-10 text-center space-y-6">
                        <div className="print:hidden text-8xl">✅</div>
                        <h2 className="text-3xl font-bold text-emerald-400 print:text-5xl print:text-black">VISITOR BADGE</h2>

                        <div className="border border-white/20 print:border-gray-300 rounded-2xl p-6 max-w-sm mx-auto bg-gray-900 print:bg-white text-left space-y-4">
                            <div className="flex justify-between border-b border-gray-700 print:border-gray-300 pb-4">
                                <div>
                                    <p className="text-sm text-gray-400 print:text-gray-500">Visitor Name</p>
                                    <h3 className="text-2xl font-bold font-sans print:text-black">{selectedVisit?.visitor?.name}</h3>
                                </div>
                                <div className="text-right">
                                    <p className="text-sm text-gray-400 print:text-gray-500">Date</p>
                                    <p className="font-semibold print:text-black">{new Date().toLocaleDateString()}</p>
                                </div>
                            </div>
                            <div>
                                <p className="text-sm text-gray-400 print:text-gray-500">Host</p>
                                <p className="font-semibold print:text-black">{selectedVisit?.host?.name}</p>
                            </div>
                            <div className="flex justify-between items-end border-t border-gray-700 print:border-gray-300 pt-4">
                                <div>
                                    <p className="text-xs text-gray-500 print:text-gray-600">ID: {selectedVisit?._id?.slice(-8).toUpperCase()}</p>
                                    <p className="text-xs text-gray-500 print:text-gray-600">SecureGate Enterprise Access</p>
                                </div>
                                <div className="bg-white p-1 rounded">
                                    {/* Mock QR since react-qr-code is missing */}
                                    <div className="w-16 h-16 bg-black flex grid grid-cols-4 grid-rows-4 gap-[1px] p-1">
                                        {Array.from({ length: 16 }).map((_, i) => <div key={i} className={Math.random() > 0.5 ? 'bg-white' : 'bg-black'}></div>)}
                                    </div>
                                </div>
                            </div>
                        </div>

                        <p className="text-gray-400 print:hidden">Host {selectedVisit?.host?.name} has been notified of arrival</p>

                        <div className="flex justify-center gap-4 mt-8 print:hidden">
                            <button onClick={reset} className="px-8 py-3 bg-white/10 rounded-xl font-medium hover:bg-white/20 transition-all text-white">
                                Next Visitor
                            </button>
                            <button onClick={printBadge} className="px-8 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-xl font-bold shadow-lg hover:from-blue-700 hover:to-indigo-700 transition-all text-white">
                                🖨️ Print Badge
                            </button>
                        </div>
                    </div>
                )}

                <div className="mt-10 print:hidden">
                    <h3 className="text-xl font-semibold mb-4 text-white">Currently Inside ({insideVisitors.length})</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {insideVisitors.map(v => (
                            <div key={v._id} className={`bg-white/5 backdrop-blur-xl border rounded-xl p-4 flex items-center justify-between
                ${v.status === 'overstayed' ? 'border-red-500/50 bg-red-900/10' : 'border-white/10'}`}>
                                <div>
                                    <p className="font-medium text-white">{v.visitor?.name}</p>
                                    <p className="text-sm text-gray-400">Host: {v.host?.name}</p>
                                    {v.status === 'overstayed' && <span className="text-xs bg-red-500 text-white px-2 py-0.5 rounded-full">OVERSTAYED</span>}
                                </div>
                                <button onClick={() => handleCheckOut(v._id)}
                                    className="px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl font-medium hover:from-blue-700 hover:to-indigo-700 transition-all">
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
