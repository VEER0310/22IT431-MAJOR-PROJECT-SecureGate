import { useState, useEffect } from 'react';
import api from '../services/api';
import DataTable from '../components/DataTable';
import Modal from '../components/Modal';
import { SkeletonTable } from '../components/Skeleton';
import { useToast } from '../components/Toast';

export default function AccessZones() {
    const [zones, setZones] = useState([]);
    const [roles, setRoles] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [form, setForm] = useState({ name: '', description: '', allowedRoles: [], maxCapacity: 100 });
    const [editId, setEditId] = useState(null);
    const toast = useToast();

    const fetchData = async () => {
        try {
            const [zonesRes, rolesRes] = await Promise.all([api.get('/access/zones'), api.get('/users/roles')]);
            setZones(zonesRes.data || []);
            setRoles(rolesRes.data || []);
        } catch (e) { toast.error('Failed'); } finally { setLoading(false); }
    };
    useEffect(() => { fetchData(); }, []);

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            if (editId) { await api.put(`/access/zones/${editId}`, form); toast.success('Zone updated'); }
            else { await api.post('/access/zones', form); toast.success('Zone created'); }
            setShowModal(false); setEditId(null); fetchData();
        } catch (e) { toast.error(e.response?.data?.message || 'Error'); }
    };

    const columns = [
        { header: 'Name', accessor: 'name' },
        { header: 'Description', render: r => r.description || '-' },
        { header: 'Allowed Roles', render: r => (r.allowedRoles || []).map(role => <span key={role._id} className="inline-block px-2 py-0.5 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 text-xs rounded-full mr-1 mb-1">{role.name}</span>) },
        { header: 'Capacity', accessor: 'maxCapacity' },
        { header: 'Status', render: r => r.isActive ? <span className="text-green-500 text-sm">Active</span> : <span className="text-red-500 text-sm">Inactive</span> },
        {
            header: 'Actions', render: r => (
                <div className="flex gap-2">
                    <button onClick={() => { setForm({ name: r.name, description: r.description || '', allowedRoles: r.allowedRoles?.map(x => x._id) || [], maxCapacity: r.maxCapacity || 100 }); setEditId(r._id); setShowModal(true); }} className="text-blue-500 text-sm">Edit</button>
                    <button onClick={async () => { if (confirm('Delete?')) { await api.delete(`/access/zones/${r._id}`); fetchData(); } }} className="text-red-500 text-sm">Delete</button>
                </div>
            )
        }
    ];

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Access Zones</h1>
                <button onClick={() => { setEditId(null); setForm({ name: '', description: '', allowedRoles: [], maxCapacity: 100 }); setShowModal(true); }} className="btn-primary">+ Add Zone</button>
            </div>
            {loading ? <SkeletonTable /> : <DataTable columns={columns} data={zones} />}
            <Modal isOpen={showModal} onClose={() => setShowModal(false)} title={editId ? 'Edit Zone' : 'Add Zone'}>
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div><label className="block text-sm font-medium mb-1">Name *</label><input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="input-field" required /></div>
                    <div><label className="block text-sm font-medium mb-1">Description</label><textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} className="input-field" rows={2} /></div>
                    <div><label className="block text-sm font-medium mb-1">Max Capacity</label><input type="number" value={form.maxCapacity} onChange={e => setForm({ ...form, maxCapacity: parseInt(e.target.value) })} className="input-field" /></div>
                    <div><label className="block text-sm font-medium mb-1">Allowed Roles</label>
                        <div className="grid grid-cols-2 gap-2">
                            {roles.map(r => (
                                <label key={r._id} className="flex items-center gap-2 text-sm">
                                    <input type="checkbox" checked={form.allowedRoles.includes(r._id)}
                                        onChange={e => { const ids = e.target.checked ? [...form.allowedRoles, r._id] : form.allowedRoles.filter(id => id !== r._id); setForm({ ...form, allowedRoles: ids }); }}
                                        className="rounded border-gray-300 dark:border-gray-600" />{r.name}
                                </label>
                            ))}
                        </div>
                    </div>
                    <div className="flex gap-3 pt-2"><button type="submit" className="btn-primary">Save</button><button type="button" onClick={() => setShowModal(false)} className="btn-secondary">Cancel</button></div>
                </form>
            </Modal>
        </div>
    );
}
