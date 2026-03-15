import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import toast from 'react-hot-toast';

const typeIcons = { overstay: '⏰', host_approval: '📋', visitor_arrival: '🚶', unauthorized_access: '🚫', info: 'ℹ️', default: '🔔' };
const typeColors = { overstay: 'border-amber-700', host_approval: 'border-blue-700', visitor_arrival: 'border-green-700', unauthorized_access: 'border-red-700' };

export default function VisitorNotifications() {
    const [notifications, setNotifications] = useState([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [loading, setLoading] = useState(true);

    useEffect(() => { fetchNotifications(); }, []);

    const fetchNotifications = async () => {
        try { const { data } = await api.get('/visitor/notifications'); setNotifications(data.notifications || []); setUnreadCount(data.unreadCount || 0); }
        catch (e) { toast.error('Failed to load notifications'); }
        finally { setLoading(false); }
    };

    const markRead = async (id) => {
        try { await api.put(`/notifications/${id}/read`); fetchNotifications(); }
        catch (e) { /* ignore */ }
    };

    const markAllRead = async () => {
        try { await api.put('/notifications/read-all'); toast.success('All marked as read'); fetchNotifications(); }
        catch (e) { /* ignore */ }
    };

    return (
        <div className="min-h-screen bg-gray-950">
            <div className="bg-gray-900/80 border-b border-gray-800 px-6 py-4">
                <div className="max-w-3xl mx-auto flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <Link to="/visitor/dashboard" className="text-gray-400 hover:text-white transition">← Back</Link>
                        <h1 className="text-xl font-bold text-white">Notifications</h1>
                        {unreadCount > 0 && <span className="px-2 py-0.5 bg-red-600 text-white text-xs rounded-full">{unreadCount}</span>}
                    </div>
                    {unreadCount > 0 && <button onClick={markAllRead} className="text-sm text-blue-400 hover:text-blue-300 transition">Mark all read</button>}
                </div>
            </div>

            <div className="max-w-3xl mx-auto p-6 space-y-3">
                {loading ? <div className="text-center py-12"><div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto" /></div> :
                    notifications.length === 0 ? <p className="text-gray-500 text-center py-12">No notifications yet</p> :
                        notifications.map(n => (
                            <div key={n._id} onClick={() => !n.isRead && markRead(n._id)}
                                className={`bg-gray-900/70 border rounded-xl p-4 cursor-pointer transition hover:border-gray-600 ${n.isRead ? 'border-gray-800 opacity-60' : typeColors[n.type] || 'border-gray-700'}`}>
                                <div className="flex items-start gap-3">
                                    <span className="text-xl flex-shrink-0">{typeIcons[n.type] || typeIcons.default}</span>
                                    <div className="flex-1">
                                        <p className={`text-sm ${n.isRead ? 'text-gray-400' : 'text-white'}`}>{n.message}</p>
                                        <p className="text-xs text-gray-500 mt-1">{new Date(n.createdAt).toLocaleString()}</p>
                                    </div>
                                    {!n.isRead && <span className="w-2 h-2 rounded-full bg-blue-500 flex-shrink-0 mt-2" />}
                                </div>
                            </div>
                        ))
                }
            </div>
        </div>
    );
}
