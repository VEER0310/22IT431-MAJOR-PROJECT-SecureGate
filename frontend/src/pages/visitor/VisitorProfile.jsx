import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../services/api';
import toast from 'react-hot-toast';

export default function VisitorProfile() {
    const [visitor, setVisitor] = useState(null);
    const [user, setUser] = useState(null);
    const [editing, setEditing] = useState(false);
    const [form, setForm] = useState({});
    const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '' });
    const [showPw, setShowPw] = useState(false);

    useEffect(() => { fetchProfile(); }, []);

    const fetchProfile = async () => {
        try { const { data } = await api.get('/visitor/profile'); setVisitor(data.visitor); setUser(data.user); setForm({ phone: data.visitor.phone, company: data.visitor.company || '', designation: data.visitor.designation || '', emergencyContact: data.visitor.emergencyContact || '' }); }
        catch (e) { toast.error('Failed to load profile'); }
    };

    const handleSave = async () => {
        try { await api.put('/visitor/profile', form); toast.success('Profile updated'); setEditing(false); fetchProfile(); }
        catch (e) { toast.error('Update failed'); }
    };

    const handleChangePassword = async (e) => {
        e.preventDefault();
        try { await api.put('/visitor/profile/password', pwForm); toast.success('Password changed'); setShowPw(false); setPwForm({ currentPassword: '', newPassword: '' }); }
        catch (e) { toast.error(e.response?.data?.message || 'Failed to change password'); }
    };

    if (!visitor) return <div className="min-h-screen bg-gray-950 flex items-center justify-center"><div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" /></div>;

    return (
        <div className="min-h-screen bg-gray-950">
            <div className="bg-gray-900/80 border-b border-gray-800 px-6 py-4">
                <div className="max-w-3xl mx-auto flex items-center gap-4">
                    <Link to="/visitor/dashboard" className="text-gray-400 hover:text-white transition">← Back</Link>
                    <h1 className="text-xl font-bold text-white">My Profile</h1>
                </div>
            </div>

            <div className="max-w-3xl mx-auto p-6 space-y-6">
                {/* Profile Card */}
                <div className="bg-gray-900/70 border border-gray-800 rounded-xl p-6">
                    <div className="flex items-center gap-4 mb-6">
                        <div className="w-16 h-16 rounded-2xl bg-gradient-to-r from-blue-500 to-cyan-400 flex items-center justify-center text-white text-2xl font-bold">{visitor.name?.[0]}</div>
                        <div>
                            <h2 className="text-xl font-bold text-white">{visitor.name}</h2>
                            <p className="text-gray-400">{user?.email}</p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {editing ? (
                            <>
                                <div><label className="block text-sm text-gray-400 mb-1">Phone</label><input type="text" value={form.phone} onChange={e => setForm(p => ({ ...p, phone: e.target.value }))} className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-white focus:ring-2 focus:ring-blue-500 outline-none" /></div>
                                <div><label className="block text-sm text-gray-400 mb-1">Company</label><input type="text" value={form.company} onChange={e => setForm(p => ({ ...p, company: e.target.value }))} className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-white focus:ring-2 focus:ring-blue-500 outline-none" /></div>
                                <div><label className="block text-sm text-gray-400 mb-1">Designation</label><input type="text" value={form.designation} onChange={e => setForm(p => ({ ...p, designation: e.target.value }))} className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-white focus:ring-2 focus:ring-blue-500 outline-none" /></div>
                                <div><label className="block text-sm text-gray-400 mb-1">Emergency Contact</label><input type="text" value={form.emergencyContact} onChange={e => setForm(p => ({ ...p, emergencyContact: e.target.value }))} className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-white focus:ring-2 focus:ring-blue-500 outline-none" /></div>
                            </>
                        ) : (
                            <>
                                <div><p className="text-gray-400 text-sm">Phone</p><p className="text-white">{visitor.phone}</p></div>
                                <div><p className="text-gray-400 text-sm">Company</p><p className="text-white">{visitor.company || 'N/A'}</p></div>
                                <div><p className="text-gray-400 text-sm">Designation</p><p className="text-white">{visitor.designation || 'N/A'}</p></div>
                                <div><p className="text-gray-400 text-sm">Emergency Contact</p><p className="text-white">{visitor.emergencyContact || 'N/A'}</p></div>
                                <div><p className="text-gray-400 text-sm">ID Type</p><p className="text-white">{visitor.idType}</p></div>
                                <div><p className="text-gray-400 text-sm">ID Number</p><p className="text-white">{visitor.idNumber || 'N/A'}</p></div>
                            </>
                        )}
                    </div>

                    <div className="flex gap-3 mt-4">
                        {editing ? (
                            <>
                                <button onClick={handleSave} className="px-4 py-2 bg-green-600 hover:bg-green-500 text-white rounded-lg text-sm transition">Save Changes</button>
                                <button onClick={() => setEditing(false)} className="px-4 py-2 bg-gray-700 text-gray-300 rounded-lg text-sm transition">Cancel</button>
                            </>
                        ) : (
                            <>
                                <button onClick={() => setEditing(true)} className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm transition">Edit Profile</button>
                                <button onClick={() => setShowPw(true)} className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-gray-300 rounded-lg text-sm transition">Change Password</button>
                            </>
                        )}
                    </div>
                </div>

                {/* Reputation & Status */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="bg-gray-900/70 border border-gray-800 rounded-xl p-6">
                        <h3 className="text-lg font-semibold text-white mb-3">⭐ Reputation</h3>
                        <div className="flex items-center gap-4">
                            <span className={`text-4xl font-bold ${visitor.reputationScore >= 80 ? 'text-green-400' : visitor.reputationScore >= 50 ? 'text-amber-400' : 'text-red-400'}`}>{visitor.reputationScore}</span>
                            <span className="text-gray-400">/ 100</span>
                        </div>
                        <p className="text-gray-500 text-sm mt-2">{visitor.reputationScore >= 80 ? 'Good standing' : visitor.reputationScore >= 50 ? 'Some violations on record' : 'Multiple violations — restricted access'}</p>
                    </div>
                    <div className="bg-gray-900/70 border border-gray-800 rounded-xl p-6">
                        <h3 className="text-lg font-semibold text-white mb-3">📋 Account Status</h3>
                        <div className="space-y-2">
                            <div className="flex justify-between"><span className="text-gray-400">Blacklisted</span><span className={visitor.isBlacklisted ? 'text-red-400' : 'text-green-400'}>{visitor.isBlacklisted ? '🚫 Yes' : '✅ No'}</span></div>
                            <div className="flex justify-between"><span className="text-gray-400">Watchlisted</span><span className={visitor.isWatchlisted ? 'text-amber-400' : 'text-green-400'}>{visitor.isWatchlisted ? '⚠️ Yes' : '✅ No'}</span></div>
                            <div className="flex justify-between"><span className="text-gray-400">Account</span><span className="text-green-400">Active</span></div>
                        </div>
                    </div>
                </div>

                {/* Password Change Modal */}
                {showPw && (
                    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50" onClick={() => setShowPw(false)}>
                        <form onSubmit={handleChangePassword} className="bg-gray-900 border border-gray-700 rounded-xl p-6 w-full max-w-sm space-y-4" onClick={e => e.stopPropagation()}>
                            <h3 className="text-lg font-semibold text-white">Change Password</h3>
                            <input type="password" value={pwForm.currentPassword} onChange={e => setPwForm(p => ({ ...p, currentPassword: e.target.value }))} required placeholder="Current Password" className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-white placeholder-gray-500 outline-none" />
                            <input type="password" value={pwForm.newPassword} onChange={e => setPwForm(p => ({ ...p, newPassword: e.target.value }))} required minLength={6} placeholder="New Password" className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-white placeholder-gray-500 outline-none" />
                            <div className="flex gap-3">
                                <button type="submit" className="flex-1 bg-blue-600 text-white py-2 rounded-lg">Update</button>
                                <button type="button" onClick={() => setShowPw(false)} className="flex-1 bg-gray-700 text-gray-300 py-2 rounded-lg">Cancel</button>
                            </div>
                        </form>
                    </div>
                )}
            </div>
        </div>
    );
}
