import { useState, useEffect } from 'react';
import api from '../services/api';
import { useToast } from '../components/Toast';
import { useSocket } from '../context/SocketContext';

import { useAuth } from '../context/AuthContext';

export default function DeviceSimulation() {
    const [form, setForm] = useState({ deviceType: 'biometric', deviceId: 'BIO-001', userId: '', visitorId: '', zoneId: '', eventType: 'entry' });
    const [personType, setPersonType] = useState('employee');
    const [users, setUsers] = useState([]);
    const [visitors, setVisitors] = useState([]);
    const [zones, setZones] = useState([]);
    const [events, setEvents] = useState([]);
    const [result, setResult] = useState(null);
    const [loading, setLoading] = useState(false);
    const toast = useToast();
    const { socket } = useSocket();

    const { user } = useAuth();
    const isEmployee = user?.role?.name === 'Employee';
    const isVisitor = user?.role?.name === 'Visitor';
    const [activeVisit, setActiveVisit] = useState(null);

    useEffect(() => {
        const fetchData = async () => {
            try {
                if (isVisitor) {
                    const [dashboardRes, eventsRes] = await Promise.all([
                        api.get('/visitor/dashboard'),
                        api.get('/devices/events?limit=20')
                    ]);
                    const active = dashboardRes.data.active;
                    setActiveVisit(active);
                    setEvents(eventsRes.data.events || []);
                    setPersonType('visitor');
                    if (active) {
                        setZones(active.zones || []);
                        if (active.zones?.length > 0) {
                            setForm(f => ({ ...f, zoneId: active.zones[0]._id, visitorId: active.visitor?._id || active.visitor }));
                        }
                    }
                    return; // Visitor initialization complete
                }

                const [u, z, v, myVisits] = await Promise.all([
                    api.get('/users'), 
                    api.get('/access/zones'), 
                    api.get('/visitors'),
                    isEmployee ? api.get('/visits') : Promise.resolve({ data: [] })
                ]);
                const allUsers = u.data.users || [];
                setUsers(allUsers);
                setZones(z.data || []); 
                
                if (isEmployee) {
                    // Include any active visits for this employee (scheduled, approved, checked-in, overstayed)
                    const visitsArr = Array.isArray(myVisits.data) ? myVisits.data : (myVisits.data.visits || []);
                    const hostedVisitorIds = visitsArr
                        .filter(v => ['scheduled', 'approved', 'checked-in', 'overstayed'].includes(v.status))
                        .map(v => v.visitor?._id || v.visitor);
                    
                    setVisitors((v.data.visitors || []).filter(vis => hostedVisitorIds.includes(vis._id)));
                } else {
                    setVisitors(v.data.visitors || []);
                }
                
                if (isEmployee) {
                    setPersonType('employee');
                    setForm(prev => ({ ...prev, userId: user._id }));
                } else {
                    const firstUser = allUsers.find(u => u.role?.name !== 'Super Admin');
                    if (firstUser) setForm(prev => ({ ...prev, userId: firstUser._id }));
                }
                
                const e = await api.get('/devices/events?limit=20');
                setEvents(e.data.events || []);
            } catch (e) { /* ignore */ }
        };
        fetchData();
    }, [isEmployee, isVisitor, user]);

    useEffect(() => {
        if (!socket) return;
        const handler = (event) => setEvents(prev => [event, ...prev].slice(0, 20));
        socket.on('device_event', handler);
        return () => socket.off('device_event', handler);
    }, [socket]);

    const handleSimulate = async (e) => {
        e.preventDefault();
        if (!form.zoneId || (!form.userId && !form.visitorId)) { toast.error('Zone and User/Visitor required'); return; }
        setLoading(true);
        try {
            const { data } = await api.post('/devices/simulate', form);
            setResult(data);
            if (data.accessGranted) toast.success(`Access granted: ${data.reason}`);
            else toast.error(`Access denied: ${data.reason}`);
        } catch (e) { toast.error(e.response?.data?.message || 'Simulation failed'); }
        finally { setLoading(false); }
    };

    const deviceIds = { biometric: 'BIO-001', rfid: 'RFID-001', qr: 'QR-001', door_controller: 'DOOR-001' };

    return (
        <div className="space-y-6">
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Device Simulation Engine</h1>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="card p-6">
                    <h3 className="text-lg font-semibold mb-4">Simulate Event</h3>
                    <form onSubmit={handleSimulate} className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                            <div><label className="block text-sm font-medium mb-1">Device Type</label>
                                <select value={form.deviceType} onChange={e => setForm({ ...form, deviceType: e.target.value, deviceId: deviceIds[e.target.value] })} className="input-field">
                                    <option value="biometric">🔐 Biometric</option>
                                    <option value="rfid">📡 RFID Reader</option>
                                    <option value="qr">📱 QR Scanner</option>
                                    <option value="door_controller">🚪 Door Controller</option>
                                </select></div>
                            <div><label className="block text-sm font-medium mb-1">Event Type</label>
                                <select value={form.eventType} onChange={e => setForm({ ...form, eventType: e.target.value })} className="input-field">
                                    <option value="entry">🟢 Entry</option>
                                    <option value="exit">🔵 Exit</option>
                                </select></div>
                        </div>
                        <div><label className="block text-sm font-medium mb-1">Zone *</label>
                            <select value={form.zoneId} onChange={e => setForm({ ...form, zoneId: e.target.value })} className="input-field" required>
                                <option value="">Select zone</option>{zones.map(z => <option key={z._id} value={z._id}>{z.name}</option>)}
                            </select></div>
                        {!isVisitor && (
                            <div className="flex gap-4 mb-2">
                                <label className="flex items-center gap-2 cursor-pointer">
                                    <input type="radio" checked={personType === 'employee'} onChange={() => { setPersonType('employee'); setForm({ ...form, visitorId: '', userId: isEmployee ? user._id : '' }) }} /> Employee
                                </label>
                                <label className="flex items-center gap-2 cursor-pointer">
                                    <input type="radio" checked={personType === 'visitor'} onChange={() => { setPersonType('visitor'); setForm({ ...form, userId: '' }) }} /> Visitor
                                </label>
                            </div>
                        )}
                        {personType === 'employee' ? (
                            <div>
                                <label className="block text-sm font-medium mb-1">Select Employee *</label>
                                {isEmployee ? (
                                    <div className="input-field bg-gray-100 dark:bg-gray-800/50 opacity-100 flex items-center gap-2">
                                        <span className="w-2 h-2 rounded-full bg-green-500"></span>
                                        {user.name} (You)
                                    </div>
                                ) : (
                                    <select 
                                        value={form.userId} 
                                        onChange={e => setForm({ ...form, userId: e.target.value })} 
                                        className="input-field" 
                                        required
                                    >
                                        <option value="">Select an employee</option>
                                        {users.filter(u => {
                                            if (u.role?.name === 'Visitor') return false; 
                                            if (user.role?.name === 'Super Admin') return true;
                                            return u.role?.name !== 'Super Admin';
                                        }).map(u => (
                                            <option key={u._id} value={u._id}>{u.name} ({u.role?.name})</option>
                                        ))}
                                    </select>
                                )}
                            </div>
                        ) : (
                            <div>
                                <label className="block text-sm font-medium mb-1">Select Visitor *</label>
                                {isVisitor ? (
                                    activeVisit ? (
                                        <div className="input-field bg-gray-100 dark:bg-gray-800/50 opacity-100 flex items-center gap-2">
                                            <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                                            {activeVisit.visitor.name} (You)
                                        </div>
                                    ) : (
                                        <div className="p-2 text-sm text-red-500 bg-red-50 dark:bg-red-900/20 rounded">
                                            You do not have an active visit to simulate.
                                        </div>
                                    )
                                ) : (
                                    <select 
                                        value={form.visitorId} 
                                        onChange={e => setForm({ ...form, visitorId: e.target.value })} 
                                        className="input-field" 
                                        required
                                        disabled={isEmployee && visitors.length === 0}
                                    >
                                        <option value="">{isEmployee && visitors.length === 0 ? 'No active visitors' : 'Select visitor'}</option>
                                        {visitors.map(v => <option key={v._id} value={v._id}>{v.name} ({v.company || 'Visitor'})</option>)}
                                    </select>
                                )}
                                {isEmployee && visitors.length === 0 && <p className="text-[10px] text-amber-500 mt-1">You aren't hosting any active scheduled/checked-in visitors right now.</p>}
                            </div>
                        )}
                        <div><label className="block text-sm font-medium mb-1">Device ID</label>
                            <input value={form.deviceId} onChange={e => setForm({ ...form, deviceId: e.target.value })} className="input-field" /></div>
                        <button type="submit" disabled={loading} className="btn-primary w-full text-lg py-3">
                            {loading ? 'Simulating...' : '⚡ Simulate Event'}
                        </button>
                    </form>
                    {result && (
                        <div className={`mt-4 p-4 rounded-xl border ${result.accessGranted ? 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800' : 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800'}`}>
                            <p className="font-semibold text-lg">{result.accessGranted ? '✅ Access Granted' : '❌ Access Denied'}</p>
                            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">{result.reason}</p>
                        </div>
                    )}
                </div>
                <div className="card p-6">
                    <h3 className="text-lg font-semibold mb-4">Live Event Feed</h3>
                    <div className="space-y-2 max-h-[500px] overflow-y-auto">
                        {events.length === 0 ? <p className="text-gray-400 text-center py-8">No events yet</p> :
                            events.map((ev, i) => (
                                <div key={ev._id || i} className={`p-3 rounded-lg border text-sm ${ev.eventType === 'entry' ? 'border-green-200 dark:border-green-800 bg-green-50 dark:bg-green-900/10' : ev.eventType === 'exit' ? 'border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-900/10' : 'border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/10'}`}>
                                    <div className="flex justify-between">
                                        <span className="font-medium">{ev.userId?.name || ev.visitorId?.name || 'Unknown'}</span>
                                        <span className="text-xs text-gray-400">{new Date(ev.timestamp).toLocaleTimeString()}</span>
                                    </div>
                                    <p className="text-gray-500 text-xs">{ev.eventType.toUpperCase()} via {ev.deviceType} → {ev.zone?.name || 'N/A'}</p>
                                </div>
                            ))}
                    </div>
                </div>
            </div>
        </div>
    );
}
