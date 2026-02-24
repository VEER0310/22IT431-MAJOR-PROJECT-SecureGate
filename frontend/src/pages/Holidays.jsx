import { useState, useEffect } from 'react';
import api from '../services/api';
import DataTable from '../components/DataTable';
import Modal from '../components/Modal';
import { useToast } from '../components/Toast';

export default function Holidays() {
    const [holidays, setHolidays] = useState([]);
    const [showModal, setShowModal] = useState(false);
    const [form, setForm] = useState({ name: '', date: '', type: 'national', description: '' });
    const [editId, setEditId] = useState(null);
    const toast = useToast();

    const fetchHolidays = async () => { try { const { data } = await api.get('/scheduling/holidays'); setHolidays(data || []); } catch (e) { /* ignore */ } };
    useEffect(() => { fetchHolidays(); }, []);

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            if (editId) { await api.put(`/scheduling/holidays/${editId}`, form); toast.success('Updated'); }
            else { await api.post('/scheduling/holidays', form); toast.success('Created'); }
            setShowModal(false); setEditId(null); fetchHolidays();
        } catch (e) { toast.error(e.response?.data?.message || 'Error'); }
    };

    const columns = [
        { header: 'Name', accessor: 'name' },
        { header: 'Date', render: r => new Date(r.date).toLocaleDateString() },
        { header: 'Type', render: r => <span className="capitalize px-2 py-1 rounded-full text-xs bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-400">{r.type}</span> },
        { header: 'Description', render: r => r.description || '-' },
        {
            header: 'Actions', render: r => (
                <div className="flex gap-2">
                    <button onClick={() => { setForm({ name: r.name, date: r.date?.split('T')[0], type: r.type, description: r.description || '' }); setEditId(r._id); setShowModal(true); }} className="text-blue-500 text-sm">Edit</button>
                    <button onClick={async () => { if (confirm('Delete?')) { await api.delete(`/scheduling/holidays/${r._id}`); fetchHolidays(); } }} className="text-red-500 text-sm">Delete</button>
                </div>
            )
        }
    ];

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Holidays</h1>
                <button onClick={() => { setEditId(null); setForm({ name: '', date: '', type: 'national', description: '' }); setShowModal(true); }} className="btn-primary">+ Add Holiday</button>
            </div>
            <DataTable columns={columns} data={holidays} />
            <Modal isOpen={showModal} onClose={() => setShowModal(false)} title={editId ? 'Edit Holiday' : 'Add Holiday'}>
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div><label className="block text-sm font-medium mb-1">Name</label><input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="input-field" required /></div>
                    <div><label className="block text-sm font-medium mb-1">Date</label><input type="date" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} className="input-field" required /></div>
                    <div><label className="block text-sm font-medium mb-1">Type</label>
                        <select value={form.type} onChange={e => setForm({ ...form, type: e.target.value })} className="input-field">
                            <option value="national">National</option><option value="optional">Optional</option><option value="restricted">Restricted</option>
                        </select></div>
                    <div><label className="block text-sm font-medium mb-1">Description</label><textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} className="input-field" rows={2} /></div>
                    <div className="flex gap-3 pt-2"><button type="submit" className="btn-primary">Save</button><button type="button" onClick={() => setShowModal(false)} className="btn-secondary">Cancel</button></div>
                </form>
            </Modal>
        </div>
    );
}
