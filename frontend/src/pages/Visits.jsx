import { useState, useEffect } from 'react';
import api from '../services/api';
import DataTable from '../components/DataTable';
import Modal from '../components/Modal';
import { SkeletonTable } from '../components/Skeleton';
import { useToast } from '../components/Toast';

export default function Visits() {
    const [visits, setVisits] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showCreate, setShowCreate] = useState(false);
    const [showDetail, setShowDetail] = useState(null);
    const [filter, setFilter] = useState('');
    const [form, setForm] = useState({ visitorData: { name: '', phone: '' }, purpose: '', scheduledIn: '', scheduledOut: '' });
    const toast = useToast();

    const [zones, setZones] = useState([]);
    const [employees, setEmployees] = useState([]);
    const [approveModal, setApproveModal] = useState({ isOpen: false, visitId: null, zones: [], remarks: '' });
    const [delegateModal, setDelegateModal] = useState({ isOpen: false, visitId: null, employeeId: '' });

    const fetchVisits = async () => {
        try { 
            const [vRes, zRes, eRes] = await Promise.all([
                api.get(`/visits${filter ? `?status=${filter}` : ''}`),
                api.get('/access/zones'),
                api.get('/users')
            ]);
            setVisits(vRes.data.visits || []); 
            setZones(zRes.data || []);
            setEmployees((eRes.data.users || []).filter(u => u.role?.name !== 'Visitor' && u.role?.name !== 'Super Admin'));
        }
        catch (e) { toast.error('Failed'); } finally { setLoading(false); }
    };
    useEffect(() => { fetchVisits(); }, [filter]);

    const handleCreate = async (e) => {
        e.preventDefault();
        if (!form.visitorData.name || !form.visitorData.phone || !form.purpose || !form.scheduledIn || !form.scheduledOut) { toast.error('All fields required'); return; }
        try { await api.post('/visits', form); toast.success('Visit pre-registered'); setShowCreate(false); fetchVisits(); }
        catch (e) { toast.error(e.response?.data?.message || 'Error'); }
    };

    const handleAction = async (id, action) => {
        try {
            if (action === 'checkin') await api.put(`/visits/${id}/checkin`);
            else if (action === 'reject') await api.put(`/visits/${id}/approve`, { approved: false });
            else if (action === 'checkout') await api.put(`/visits/${id}/checkout`);
            toast.success(`Visit ${action} successful`);
            fetchVisits(); setShowDetail(null);
        } catch (e) { toast.error(e.response?.data?.message || 'Error'); }
    };

    const handleApproveSubmit = async (e) => {
        e.preventDefault();
        try {
            await api.put(`/visits/${approveModal.visitId}/approve`, { 
                approved: true, 
                zones: approveModal.zones,
                remarks: approveModal.remarks 
            });
            toast.success('Visit approved successfully');
            setApproveModal({ isOpen: false, visitId: null, zones: [], remarks: '' });
            fetchVisits();
        } catch (e) { toast.error(e.response?.data?.message || 'Error'); }
    };

    const handleDelegateSubmit = async (e) => {
        e.preventDefault();
        try {
            await api.put(`/visits/${delegateModal.visitId}/delegate`, { delegateToId: delegateModal.employeeId });
            toast.success('Visit delegated successfully');
            setDelegateModal({ isOpen: false, visitId: null, employeeId: '' });
            fetchVisits();
        } catch (e) { toast.error(e.response?.data?.message || 'Error'); }
    };

    const statusColors = { scheduled: 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400', 'checked-in': 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400', approved: 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400', rejected: 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400', completed: 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400', overstayed: 'bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-400' };

    const columns = [
        { header: 'Visitor', render: r => r.visitor?.name || 'N/A' },
        { header: 'Host', render: r => r.host?.name || 'N/A' },
        { header: 'Purpose', accessor: 'purpose' },
        { header: 'Scheduled', render: r => new Date(r.scheduledIn).toLocaleString() },
        { header: 'Status', render: r => <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusColors[r.status] || ''}`}>{r.status}</span> },
        { header: 'Zones', render: r => r.zones && r.zones.length > 0 ? <div className="flex flex-wrap gap-1">{r.zones.map(z => <span key={z._id} className="text-[10px] bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 px-1.5 py-0.5 rounded border border-blue-100 dark:border-blue-800">{z.name}</span>)}</div> : <span className="text-gray-400 text-xs">Reception only</span> },
        { header: 'OTP', render: r => <span className="font-mono text-xs">{r.otp}</span> },
        {
            header: 'Actions', render: r => (
                <div className="flex gap-1">
                    {['scheduled', 'approved'].includes(r.status) && <button onClick={() => handleAction(r._id, 'checkin')} className="text-xs btn-primary px-2 py-1">Check In</button>}
                    {['scheduled', 'checked-in'].includes(r.status) && <>
                        <button onClick={() => setApproveModal({ isOpen: true, visitId: r._id, zones: r.zones?.map(z => z._id) || [], remarks: '' })} className="text-xs btn-success px-2 py-1">Approve</button>
                        <button onClick={() => setDelegateModal({ isOpen: true, visitId: r._id, employeeId: '' })} className="text-xs btn-secondary px-2 py-1">Delegate</button>
                        <button onClick={() => handleAction(r._id, 'reject')} className="text-xs btn-danger px-2 py-1">Reject</button>
                    </>}
                    {['checked-in', 'approved', 'overstayed'].includes(r.status) && <button onClick={() => handleAction(r._id, 'checkout')} className="text-xs btn-secondary px-2 py-1">Check Out</button>}
                </div>
            )
        }
    ];

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Visit Management</h1>
                <button onClick={() => setShowCreate(true)} className="btn-primary">+ Pre-Register Visit</button>
            </div>
            <div className="flex gap-2 flex-wrap">
                {['', 'scheduled', 'checked-in', 'approved', 'overstayed', 'completed', 'rejected'].map(s => (
                    <button key={s} onClick={() => setFilter(s)} className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${filter === s ? 'bg-blue-600 text-white' : 'bg-gray-200 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-300 dark:hover:bg-gray-700'}`}>
                        {s || 'All'}
                    </button>
                ))}
            </div>
            {loading ? <SkeletonTable /> : <DataTable columns={columns} data={visits} />}
            <Modal isOpen={showCreate} onClose={() => setShowCreate(false)} title="Pre-Register Visit" size="lg">
                <form onSubmit={handleCreate} className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                        <div><label className="block text-sm font-medium mb-1">Visitor Name *</label><input value={form.visitorData.name} onChange={e => setForm({ ...form, visitorData: { ...form.visitorData, name: e.target.value } })} className="input-field" required /></div>
                        <div><label className="block text-sm font-medium mb-1">Phone *</label><input value={form.visitorData.phone} onChange={e => setForm({ ...form, visitorData: { ...form.visitorData, phone: e.target.value } })} className="input-field" required /></div>
                    </div>
                    <div><label className="block text-sm font-medium mb-1">Purpose *</label><input value={form.purpose} onChange={e => setForm({ ...form, purpose: e.target.value })} className="input-field" required /></div>
                    <div className="grid grid-cols-2 gap-4">
                        <div><label className="block text-sm font-medium mb-1">Expected In *</label><input type="datetime-local" value={form.scheduledIn} onChange={e => setForm({ ...form, scheduledIn: e.target.value })} className="input-field" required /></div>
                        <div><label className="block text-sm font-medium mb-1">Expected Out *</label><input type="datetime-local" value={form.scheduledOut} onChange={e => setForm({ ...form, scheduledOut: e.target.value })} className="input-field" required /></div>
                    </div>
                    <div className="flex gap-3 pt-2"><button type="submit" className="btn-primary">Register</button><button type="button" onClick={() => setShowCreate(false)} className="btn-secondary">Cancel</button></div>
                </form>
            </Modal>

            <Modal isOpen={approveModal.isOpen} onClose={() => setApproveModal({ isOpen: false, visitId: null, zones: [], remarks: '' })} title="Approve Visit & Assign Zones">
                <form onSubmit={handleApproveSubmit} className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium mb-2">Assign Access Zones *</label>
                        <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-2 custom-scrollbar">
                            {zones.map(z => (
                                <label key={z._id} className={`flex items-center gap-2 p-2 rounded-lg border cursor-pointer transition ${approveModal.zones.includes(z._id) ? 'border-green-500 bg-green-50 dark:bg-green-900/20' : 'border-gray-200 dark:border-gray-800 hover:border-gray-300 dark:hover:border-gray-700'}`}>
                                    <input 
                                        type="checkbox" 
                                        className="rounded text-green-600 focus:ring-green-500" 
                                        checked={approveModal.zones.includes(z._id)}
                                        onChange={(e) => {
                                            const newZones = e.target.checked 
                                                ? [...approveModal.zones, z._id]
                                                : approveModal.zones.filter(id => id !== z._id);
                                            setApproveModal(p => ({ ...p, zones: newZones }));
                                        }}
                                    />
                                    <span className="text-xs font-medium">{z.name}</span>
                                </label>
                            ))}
                        </div>
                        <p className="text-xs text-gray-500 mt-2">Grant access to specific zones for this visitor.</p>
                    </div>
                    <div>
                        <label className="block text-sm font-medium mb-1">Remarks (Optional)</label>
                        <textarea value={approveModal.remarks} onChange={e => setApproveModal({ ...approveModal, remarks: e.target.value })} className="input-field min-h-[80px]" placeholder="Any special instructions..." />
                    </div>
                    <div className="flex gap-3 justify-end pt-2">
                        <button type="button" onClick={() => setApproveModal({ isOpen: false, visitId: null, zones: [], remarks: '' })} className="btn-secondary">Cancel</button>
                        <button type="submit" className="btn-success">Confirm Approval</button>
                    </div>
                </form>
            </Modal>

            <Modal isOpen={delegateModal.isOpen} onClose={() => setDelegateModal({ isOpen: false, visitId: null, employeeId: '' })} title="Delegate Host Responsibilities">
                <form onSubmit={handleDelegateSubmit} className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium mb-1">Select New Host *</label>
                        <select 
                            value={delegateModal.employeeId} 
                            onChange={e => setDelegateModal({ ...delegateModal, employeeId: e.target.value })} 
                            className="input-field" 
                            required
                        >
                            <option value="">Select an employee</option>
                            {employees.map(emp => (
                                <option key={emp._id} value={emp._id}>{emp.name} ({emp.role?.name})</option>
                            ))}
                        </select>
                        <p className="text-xs text-gray-500 mt-2">The selected employee will become the primary host for this visit.</p>
                    </div>
                    <div className="flex gap-3 justify-end pt-2">
                        <button type="button" onClick={() => setDelegateModal({ isOpen: false, visitId: null, employeeId: '' })} className="btn-secondary">Cancel</button>
                        <button type="submit" className="btn-primary">Confirm Delegation</button>
                    </div>
                </form>
            </Modal>
        </div>
    );
}
