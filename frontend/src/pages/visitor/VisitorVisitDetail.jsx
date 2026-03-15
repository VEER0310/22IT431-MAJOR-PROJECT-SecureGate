import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../../services/api';
import toast from 'react-hot-toast';

export default function VisitorVisitDetail() {
    const { id } = useParams();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [showBadge, setShowBadge] = useState(false);

    useEffect(() => { fetchDetails(); }, [id]);

    const fetchDetails = async () => {
        try { const { data } = await api.get(`/visitor/visits/${id}`); setData(data); }
        catch (e) { toast.error('Failed to load visit details'); }
        finally { setLoading(false); }
    };

    const handleCheckIn = async () => {
        try { await api.post(`/visitor/visits/${id}/checkin`); toast.success('Checked in!'); fetchDetails(); }
        catch (e) { toast.error(e.response?.data?.message || 'Check-in failed'); }
    };

    const handleCheckOut = async () => {
        try { const { data } = await api.post(`/visitor/visits/${id}/checkout`); toast.success(`Checked out! Duration: ${data.summary.totalTime}`); fetchDetails(); }
        catch (e) { toast.error(e.response?.data?.message || 'Checkout failed'); }
    };

    const handleCancel = async () => {
        if (!confirm('Cancel this visit?')) return;
        try { await api.post(`/visitor/visits/${id}/cancel`); toast.success('Visit cancelled'); fetchDetails(); }
        catch (e) { toast.error(e.response?.data?.message || 'Cancel failed'); }
    };

    if (loading) return <div className="min-h-screen bg-gray-950 flex items-center justify-center"><div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" /></div>;
    if (!data) return null;

    const { visit, badge, movements } = data;

    return (
        <div className="min-h-screen bg-gray-950">
            <div className="bg-gray-900/80 border-b border-gray-800 px-6 py-4">
                <div className="max-w-4xl mx-auto flex items-center gap-4">
                    <Link to="/visitor/visits" className="text-gray-400 hover:text-white transition">← Back</Link>
                    <h1 className="text-xl font-bold text-white">Visit Details</h1>
                </div>
            </div>

            <div className="max-w-4xl mx-auto p-6 space-y-6">
                {/* Status + Actions */}
                <div className="bg-gray-900/70 border border-gray-800 rounded-xl p-6">
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="text-lg font-semibold text-white">{visit.purpose}</h2>
                        <span className={`px-4 py-1.5 rounded-full text-sm font-medium ${visit.status === 'checked-in' ? 'bg-green-600/30 text-green-300' : visit.status === 'approved' ? 'bg-blue-600/30 text-blue-300' : visit.status === 'completed' ? 'bg-gray-600/30 text-gray-300' : visit.status === 'rejected' ? 'bg-red-600/30 text-red-300' : visit.status === 'overstayed' ? 'bg-amber-600/30 text-amber-300' : 'bg-gray-600/30 text-gray-300'}`}>
                            {visit.status.toUpperCase()}
                        </span>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
                        <div><span className="text-gray-400">Host</span><p className="text-white font-medium">{visit.host?.name}</p></div>
                        <div><span className="text-gray-400">Zone</span><p className="text-white font-medium">{visit.zone?.name || 'Reception'}</p></div>
                        <div><span className="text-gray-400">Scheduled In</span><p className="text-white">{new Date(visit.scheduledIn).toLocaleString()}</p></div>
                        <div><span className="text-gray-400">Scheduled Out</span><p className="text-white">{new Date(visit.scheduledOut).toLocaleString()}</p></div>
                        {visit.actualIn && <div><span className="text-gray-400">Actual In</span><p className="text-green-400">{new Date(visit.actualIn).toLocaleString()}</p></div>}
                        {visit.actualOut && <div><span className="text-gray-400">Actual Out</span><p className="text-blue-400">{new Date(visit.actualOut).toLocaleString()}</p></div>}
                    </div>

                    {/* OTP + QR */}
                    {['scheduled', 'approved', 'checked-in'].includes(visit.status) && (
                        <div className="grid grid-cols-2 gap-4 mt-4">
                            <div className="bg-blue-900/20 border border-blue-800 rounded-lg p-3 text-center">
                                <p className="text-blue-400 text-xs mb-1">Check-in OTP</p>
                                <p className="text-2xl font-mono font-bold text-white">{visit.otp}</p>
                            </div>
                            <div className="bg-gray-800 rounded-lg p-3 text-center">
                                <p className="text-gray-400 text-xs mb-1">QR Code</p>
                                <p className="text-xs font-mono text-white break-all">{visit.qrCode}</p>
                            </div>
                        </div>
                    )}

                    {/* Action Buttons */}
                    <div className="flex gap-3 mt-4 flex-wrap">
                        {(visit.status === 'approved' || visit.status === 'scheduled') && <button onClick={handleCheckIn} className="px-5 py-2.5 bg-gradient-to-r from-green-600 to-emerald-500 text-white rounded-lg font-medium transition hover:shadow-lg hover:shadow-green-500/20">✓ Self Check-In</button>}
                        {['checked-in', 'overstayed'].includes(visit.status) && <button onClick={handleCheckOut} className="px-5 py-2.5 bg-gradient-to-r from-red-600 to-orange-500 text-white rounded-lg font-medium transition">↩ Self Check-Out</button>}
                        {badge && <button onClick={() => setShowBadge(true)} className="px-5 py-2.5 bg-gradient-to-r from-blue-600 to-cyan-500 text-white rounded-lg font-medium transition">🪪 View Badge</button>}
                        {['scheduled', 'approved'].includes(visit.status) && <button onClick={handleCancel} className="px-4 py-2.5 bg-gray-700 hover:bg-gray-600 text-gray-300 rounded-lg text-sm transition">Cancel Visit</button>}
                    </div>
                </div>

                {/* Audit Trail */}
                {visit.auditTrail?.length > 0 && (
                    <div className="bg-gray-900/70 border border-gray-800 rounded-xl p-6">
                        <h3 className="text-lg font-semibold text-white mb-4">📜 Audit Trail</h3>
                        <div className="space-y-3">
                            {visit.auditTrail.map((entry, i) => (
                                <div key={i} className="flex gap-3 text-sm">
                                    <div className="w-2 h-2 rounded-full bg-blue-500 mt-2 flex-shrink-0" />
                                    <div>
                                        <p className="text-white">{entry.details || entry.action}</p>
                                        <p className="text-gray-500 text-xs">{new Date(entry.timestamp).toLocaleString()}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Movements */}
                {movements?.length > 0 && (
                    <div className="bg-gray-900/70 border border-gray-800 rounded-xl p-6">
                        <h3 className="text-lg font-semibold text-white mb-4">🗺️ Movement Trail</h3>
                        <div className="space-y-2">
                            {movements.map((m, i) => (
                                <div key={i} className="flex items-center gap-3 text-sm bg-gray-800/50 rounded-lg p-3">
                                    <span className={`w-2 h-2 rounded-full ${m.eventType === 'entry' ? 'bg-green-500' : m.eventType === 'exit' ? 'bg-red-500' : 'bg-yellow-500'}`} />
                                    <span className="text-white">{m.eventType.toUpperCase()}</span>
                                    <span className="text-gray-400">—</span>
                                    <span className="text-gray-300">{m.zone?.name || 'Unknown Zone'}</span>
                                    <span className="text-gray-500 ml-auto text-xs">{new Date(m.timestamp).toLocaleString()}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>

            {/* Badge Modal */}
            {showBadge && badge && (
                <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={() => setShowBadge(false)}>
                    <div className="w-full max-w-sm bg-white rounded-2xl overflow-hidden shadow-2xl" onClick={e => e.stopPropagation()}>
                        {/* Badge Header - color coded */}
                        <div className={`p-6 text-center ${badge.category === 'Regular' ? 'bg-gradient-to-r from-blue-600 to-cyan-500' : badge.category === 'Monitored' ? 'bg-gradient-to-r from-amber-600 to-orange-500' : 'bg-gradient-to-r from-red-600 to-pink-500'}`}>
                            <div className="w-20 h-20 rounded-full bg-white/20 mx-auto mb-3 flex items-center justify-center text-white text-3xl font-bold">{badge.visitorName?.[0]}</div>
                            <h3 className="text-xl font-bold text-white">{badge.visitorName}</h3>
                            <p className="text-white/80 text-sm">{badge.company}</p>
                            <span className="inline-block mt-2 px-3 py-0.5 bg-white/20 rounded-full text-white text-xs font-medium">{badge.category.toUpperCase()} VISITOR</span>
                        </div>
                        <div className="p-6 space-y-3">
                            <div className="flex justify-between text-sm"><span className="text-gray-500">Host</span><span className="font-medium text-gray-800">{badge.hostName}</span></div>
                            <div className="flex justify-between text-sm"><span className="text-gray-500">Department</span><span className="font-medium text-gray-800">{badge.hostDepartment}</span></div>
                            <div className="flex justify-between text-sm"><span className="text-gray-500">Visit ID</span><span className="font-mono font-bold text-gray-800">{badge.visitId}</span></div>
                            <div className="flex justify-between text-sm"><span className="text-gray-500">Valid From</span><span className="text-gray-800">{new Date(badge.validFrom).toLocaleString()}</span></div>
                            <div className="flex justify-between text-sm"><span className="text-gray-500">Valid Until</span><span className="text-gray-800">{new Date(badge.validUntil).toLocaleString()}</span></div>
                            <div className="flex justify-between text-sm"><span className="text-gray-500">Zones</span><span className="text-gray-800">{badge.allowedZones.join(', ')}</span></div>
                            <div className="bg-gray-100 rounded-lg p-3 text-center mt-4">
                                <p className="text-xs text-gray-500 mb-1">QR / Scan Code</p>
                                <p className="font-mono text-sm font-bold text-gray-800 break-all">{badge.qrCode}</p>
                            </div>
                            <div className="bg-blue-50 rounded-lg p-3 text-center">
                                <p className="text-xs text-blue-500 mb-1">OTP</p>
                                <p className="font-mono text-2xl font-bold text-blue-700">{badge.otp}</p>
                            </div>
                        </div>
                        <div className="px-6 pb-6 flex gap-2">
                            <button onClick={() => window.print()} className="flex-1 bg-blue-600 text-white py-2.5 rounded-lg font-medium hover:bg-blue-500 transition text-sm">🖨️ Print Badge</button>
                            <button onClick={() => setShowBadge(false)} className="flex-1 bg-gray-200 text-gray-700 py-2.5 rounded-lg font-medium hover:bg-gray-300 transition text-sm">Close</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
