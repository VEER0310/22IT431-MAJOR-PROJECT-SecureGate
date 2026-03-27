import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import toast from 'react-hot-toast';

export default function VisitorDashboard() {
    const { user, logout } = useAuth();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const navigate = useNavigate();

    useEffect(() => { fetchDashboard(); }, []);

    const fetchDashboard = async () => {
        try { const { data } = await api.get('/visitor/dashboard'); setData(data); }
        catch (e) { toast.error('Failed to load dashboard'); }
        finally { setLoading(false); }
    };

    const handleLogout = async () => { await logout(); navigate('/visitor/login'); };

    if (loading) return <div className="min-h-screen bg-gray-950 flex items-center justify-center"><div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" /></div>;
    if (!data) return <div className="min-h-screen bg-gray-950 flex items-center justify-center text-white">Failed to load</div>;

    const { visitor, upcoming, active, stats, reputationBreakdown } = data;

    return (
        <div className="min-h-screen bg-gray-950">
            {/* Top Bar */}
            <div className="bg-gray-900/80 border-b border-gray-800 px-6 py-4">
                <div className="max-w-7xl mx-auto flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-r from-blue-500 to-cyan-400 flex items-center justify-center text-white font-bold text-lg">{visitor.name?.[0]}</div>
                        <div>
                            <h1 className="text-white font-semibold text-lg">Welcome, {visitor.name}</h1>
                            <p className="text-gray-400 text-sm">{visitor.company || 'Individual Visitor'}</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-3">
                        <Link to="/visitor/notifications" className="relative p-2 rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-400 hover:text-white transition">
                            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" /></svg>
                            {stats.unreadNotifs > 0 && <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center">{stats.unreadNotifs}</span>}
                        </Link>
                        <Link to="/visitor/profile" className="p-2 rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-400 hover:text-white transition">
                            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5.121 17.804A13.937 13.937 0 0112 16c2.5 0 4.847.655 6.879 1.804M15 10a3 3 0 11-6 0 3 3 0 016 0zm6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                        </Link>
                        <button onClick={handleLogout} className="px-4 py-2 rounded-lg bg-red-900/30 hover:bg-red-800/50 text-red-400 text-sm transition">Logout</button>
                    </div>
                </div>
            </div>

            <div className="max-w-7xl mx-auto p-6 space-y-6">
                {/* Blacklist Warning */}
                {visitor.isBlacklisted && (
                    <div className="bg-red-900/40 border border-red-700 rounded-xl p-4 flex items-center gap-3">
                        <span className="text-2xl">🚫</span>
                        <div><p className="text-red-300 font-semibold">Account Blacklisted</p><p className="text-red-400 text-sm">{visitor.blacklistReason}</p></div>
                    </div>
                )}
                {visitor.isWatchlisted && (
                    <div className="bg-amber-900/40 border border-amber-700 rounded-xl p-4 flex items-center gap-3">
                        <span className="text-2xl">⚠️</span>
                        <div><p className="text-amber-300 font-semibold">Account on Watchlist</p><p className="text-amber-400 text-sm">{visitor.watchlistReason}</p></div>
                    </div>
                )}

                {/* Stats Row */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {[
                        { label: 'Total Visits', value: stats.totalVisits, icon: '📋', color: 'blue' },
                        { label: 'Completed', value: stats.completedVisits, icon: '✅', color: 'green' },
                        { label: 'Overstays', value: stats.overstayCount, icon: '⏰', color: 'amber' },
                        { label: 'Reputation', value: `${visitor.reputationScore}/100`, icon: '⭐', color: visitor.reputationScore >= 80 ? 'green' : visitor.reputationScore >= 50 ? 'amber' : 'red' },
                    ].map((s, i) => (
                        <div key={i} className={`bg-gray-900/70 border border-gray-800 rounded-xl p-4 hover:border-${s.color}-700/50 transition`}>
                            <div className="flex items-center justify-between mb-2">
                                <span className="text-2xl">{s.icon}</span>
                                <span className={`text-2xl font-bold text-${s.color}-400`}>{s.value}</span>
                            </div>
                            <p className="text-gray-400 text-sm">{s.label}</p>
                        </div>
                    ))}
                </div>

                {/* Quick Actions */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <Link to="/visitor/request-visit" className="bg-gradient-to-r from-blue-600/20 to-cyan-600/20 border border-blue-700/50 rounded-xl p-4 hover:from-blue-600/30 hover:to-cyan-600/30 transition text-center group">
                        <div className="text-3xl mb-2 group-hover:scale-110 transition-transform">📝</div>
                        <p className="text-white font-medium text-sm">Request Visit</p>
                    </Link>
                    <Link to="/visitor/visits" className="bg-gradient-to-r from-purple-600/20 to-pink-600/20 border border-purple-700/50 rounded-xl p-4 hover:from-purple-600/30 hover:to-pink-600/30 transition text-center group">
                        <div className="text-3xl mb-2 group-hover:scale-110 transition-transform">📅</div>
                        <p className="text-white font-medium text-sm">My Visits</p>
                    </Link>
                    <Link to="/visitor/profile" className="bg-gradient-to-r from-green-600/20 to-emerald-600/20 border border-green-700/50 rounded-xl p-4 hover:from-green-600/30 hover:to-emerald-600/30 transition text-center group">
                        <div className="text-3xl mb-2 group-hover:scale-110 transition-transform">👤</div>
                        <p className="text-white font-medium text-sm">My Profile</p>
                    </Link>
                    <Link to="/visitor/simulate" className="bg-gradient-to-r from-orange-600/20 to-red-600/20 border border-orange-700/50 rounded-xl p-4 hover:from-orange-600/30 hover:to-red-600/30 transition text-center group">
                        <div className="text-3xl mb-2 group-hover:scale-110 transition-transform">🚪</div>
                        <p className="text-white font-medium text-sm">Virtual Access</p>
                    </Link>
                </div>

                {/* Active Visit Card */}
                {active && (
                    <div className="bg-gradient-to-r from-green-900/40 to-emerald-900/40 border border-green-700 rounded-xl p-6">
                        <div className="flex items-center justify-between mb-4">
                            <h2 className="text-lg font-semibold text-green-300">🟢 Currently Active Visit</h2>
                            <span className="px-3 py-1 bg-green-600/30 text-green-300 rounded-full text-sm font-medium">{active.status}</span>
                        </div>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                            <div><p className="text-gray-400">Host</p><p className="text-white font-medium">{active.host?.name}</p></div>
                            <div><p className="text-gray-400">Purpose</p><p className="text-white font-medium">{active?.purpose}</p></div>
                            <div><p className="text-gray-400">Zone(s)</p><p className="text-white font-medium">{active?.zones?.map(z => z.name).join(', ') || (active?.zone?.name) || 'General'}</p></div>
                            <div><p className="text-gray-400">Until</p><p className="text-white font-medium">{new Date(active.scheduledOut).toLocaleTimeString()}</p></div>
                        </div>
                        <div className="flex gap-3 mt-4">
                            <Link to={`/visitor/visits/${active._id}`} className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm transition">View Badge</Link>
                            <button onClick={async () => { try { await api.post(`/visitor/visits/${active._id}/checkout`); toast.success('Checked out!'); fetchDashboard(); } catch (e) { toast.error(e.response?.data?.message || 'Checkout failed'); } }}
                                className="px-4 py-2 bg-red-600/80 hover:bg-red-500 text-white rounded-lg text-sm transition">Check Out</button>
                        </div>
                    </div>
                )}

                {/* Upcoming Visits */}
                <div className="bg-gray-900/70 border border-gray-800 rounded-xl p-6">
                    <h2 className="text-lg font-semibold text-white mb-4">📅 Upcoming Visits</h2>
                    {upcoming?.length > 0 ? (
                        <div className="space-y-3">
                            {upcoming.map(v => (
                                <div key={v._id} className="bg-gray-800/50 rounded-lg p-4 flex items-center justify-between">
                                    <div>
                                        <p className="text-white font-medium">{v.purpose}</p>
                                        <p className="text-gray-400 text-sm">Host: {v.host?.name} | {new Date(v.scheduledIn).toLocaleDateString()} {new Date(v.scheduledIn).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                                    </div>
                                    <Link to={`/visitor/visits/${v._id}`} className="px-3 py-1.5 bg-blue-600/30 hover:bg-blue-600/50 text-blue-300 rounded-lg text-sm transition">Details</Link>
                                </div>
                            ))}
                        </div>
                    ) : <p className="text-gray-500 text-center py-8">No upcoming visits</p>}
                </div>

                {/* Reputation Score */}
                <div className="bg-gray-900/70 border border-gray-800 rounded-xl p-6">
                    <h2 className="text-lg font-semibold text-white mb-4">⭐ Reputation Score</h2>
                    <div className="flex items-center gap-6">
                        <div className="relative w-24 h-24">
                            <svg className="w-24 h-24 transform -rotate-90" viewBox="0 0 100 100">
                                <circle cx="50" cy="50" r="42" fill="none" stroke="#1f2937" strokeWidth="8" />
                                <circle cx="50" cy="50" r="42" fill="none" stroke={visitor.reputationScore >= 80 ? '#22c55e' : visitor.reputationScore >= 50 ? '#f59e0b' : '#ef4444'} strokeWidth="8" strokeDasharray={`${visitor.reputationScore * 2.64} 264`} strokeLinecap="round" />
                            </svg>
                            <span className="absolute inset-0 flex items-center justify-center text-2xl font-bold text-white">{visitor.reputationScore}</span>
                        </div>
                        <div className="space-y-1 text-sm">
                            <p className="text-gray-400">Base Score: <span className="text-white">100</span></p>
                            {reputationBreakdown.overstayPenalty !== 0 && <p className="text-red-400">Overstay Penalty: {reputationBreakdown.overstayPenalty}</p>}
                            {reputationBreakdown.rejectionPenalty !== 0 && <p className="text-amber-400">Rejection Penalty: {reputationBreakdown.rejectionPenalty}</p>}
                            {reputationBreakdown.completionBonus > 0 && <p className="text-green-400">Completion Bonus: +{reputationBreakdown.completionBonus}</p>}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
