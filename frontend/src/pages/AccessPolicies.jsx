import { useState, useEffect } from 'react';
import api from '../services/api';
import DataTable from '../components/DataTable';
import Modal from '../components/Modal';
import { SkeletonTable } from '../components/Skeleton';
import { useToast } from '../components/Toast';

export default function AccessPolicies() {
    const [policies, setPolicies] = useState([]);
    const [zones, setZones] = useState([]);
    const [roles, setRoles] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [form, setForm] = useState({ name: '', zone: '', roles: [], timeFrom: '09:00', timeTo: '18:00', daysAllowed: [1, 2, 3, 4, 5], description: '' });
    const [editId, setEditId] = useState(null);
    const toast = useToast();

    const fetchData = async () => {
        try {
            const [polRes, zoneRes, roleRes] = await Promise.all([api.get('/access/policies'), api.get('/access/zones'), api.get('/users/roles')]);
            setPolicies(polRes.data || []); setZones(zoneRes.data || []); setRoles(roleRes.data || []);
        } catch (e) { toast.error('Failed'); } finally { setLoading(false); }
    };
    useEffect(() => { fetchData(); }, []);

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            if (editId) { await api.put(`/access/policies/${editId}`, form); toast.success('Policy updated'); }
            else { await api.post('/access/policies', form); toast.success('Policy created'); }
            setShowModal(false); setEditId(null); fetchData();
        } catch (e) { toast.error(e.response?.data?.message || 'Error'); }
    };

    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const columns = [
        { header: 'Name', accessor: 'name' },
        { header: 'Zone', render: r => r.zone?.name || '-' },
        { header: 'Roles', render: r => (r.roles || []).map(role => <span key={role._id} className="inline-block px-2 py-0.5 bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-400 text-xs rounded-full mr-1">{role.name}</span>) },
        { header: 'Time', render: r => `${r.timeFrom} - ${r.timeTo}` },
        { header: 'Days', render: r => (r.daysAllowed || []).map(d => days[d]).join(', ') },
        {
            header: 'Actions', render: r => (
                <div className="flex gap-2">
                    <button onClick={() => { setForm({ name: r.name, zone: r.zone?._id || '', roles: r.roles?.map(x => x._id) || [], timeFrom: r.timeFrom, timeTo: r.timeTo, daysAllowed: r.daysAllowed || [], description: r.description || '' }); setEditId(r._id); setShowModal(true); }} className="text-blue-500 text-sm">Edit</button>
                    <button onClick={async () => { if (confirm('Delete?')) { await api.delete(`/access/policies/${r._id}`); fetchData(); } }} className="text-red-500 text-sm">Delete</button>
                </div>
            )
        }
    ];

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Access Policies</h1>
                <button onClick={() => { setEditId(null); setForm({ name: '', zone: '', roles: [], timeFrom: '09:00', timeTo: '18:00', daysAllowed: [1, 2, 3, 4, 5], description: '' }); setShowModal(true); }} className="btn-primary">+ Add Policy</button>
            </div>
            {loading ? <SkeletonTable /> : <DataTable columns={columns} data={policies} />}
            <Modal isOpen={showModal} onClose={() => setShowModal(false)} title={editId ? 'Edit Policy' : 'Add Policy'} size="lg">
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div><label className="block text-sm font-medium mb-1">Name *</label><input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="input-field" required /></div>
                    <div><label className="block text-sm font-medium mb-1">Zone *</label>
                        <select value={form.zone} onChange={e => setForm({ ...form, zone: e.target.value })} className="input-field" required>
                            <option value="">Select zone</option>{zones.map(z => <option key={z._id} value={z._id}>{z.name}</option>)}
                        </select></div>
                    <div className="grid grid-cols-2 gap-4">
                        <div><label className="block text-sm font-medium mb-1">Time From</label><input type="time" value={form.timeFrom} onChange={e => setForm({ ...form, timeFrom: e.target.value })} className="input-field" /></div>
                        <div><label className="block text-sm font-medium mb-1">Time To</label><input type="time" value={form.timeTo} onChange={e => setForm({ ...form, timeTo: e.target.value })} className="input-field" /></div>
                    </div>
                    <div><label className="block text-sm font-medium mb-1">Days Allowed</label>
                        <div className="flex gap-2 flex-wrap">{days.map((d, i) => (
                            <label key={i} className={`px-3 py-1.5 rounded-lg text-sm cursor-pointer transition-colors ${form.daysAllowed.includes(i) ? 'bg-blue-600 text-white' : 'bg-gray-200 dark:bg-gray-800 text-gray-600 dark:text-gray-400'}`}>
                                <input type="checkbox" className="hidden" checked={form.daysAllowed.includes(i)} onChange={e => { const d2 = e.target.checked ? [...form.daysAllowed, i] : form.daysAllowed.filter(x => x !== i); setForm({ ...form, daysAllowed: d2 }); }} />{d}
                            </label>
                        ))}</div>
                    </div>
                    <div className="flex gap-3 pt-2"><button type="submit" className="btn-primary">Save</button><button type="button" onClick={() => setShowModal(false)} className="btn-secondary">Cancel</button></div>
                </form>
            </Modal>
        </div>
    );
}
