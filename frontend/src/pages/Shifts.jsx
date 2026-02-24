import { useState, useEffect } from 'react';
import api from '../services/api';
import DataTable from '../components/DataTable';
import Modal from '../components/Modal';
import { useToast } from '../components/Toast';

export default function Shifts() {
    const [shifts, setShifts] = useState([]);
    const [showModal, setShowModal] = useState(false);
    const [form, setForm] = useState({ name: '', type: 'fixed', startTime: '09:00', endTime: '18:00', gracePeriod: 15, breakDuration: 60, weeklyOffs: [0, 6] });
    const [editId, setEditId] = useState(null);
    const toast = useToast();

    const fetchShifts = async () => { try { const { data } = await api.get('/scheduling/shifts'); setShifts(data || []); } catch (e) { /* ignore */ } };
    useEffect(() => { fetchShifts(); }, []);

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            if (editId) { await api.put(`/scheduling/shifts/${editId}`, form); toast.success('Updated'); }
            else { await api.post('/scheduling/shifts', form); toast.success('Created'); }
            setShowModal(false); setEditId(null); fetchShifts();
        } catch (e) { toast.error(e.response?.data?.message || 'Error'); }
    };

    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const columns = [
        { header: 'Name', accessor: 'name' },
        { header: 'Type', render: r => <span className="capitalize">{r.type}</span> },
        { header: 'Time', render: r => `${r.startTime} - ${r.endTime}` },
        { header: 'Grace (min)', accessor: 'gracePeriod' },
        { header: 'Break (min)', accessor: 'breakDuration' },
        { header: 'Weekly Offs', render: r => (r.weeklyOffs || []).map(d => days[d]).join(', ') },
        {
            header: 'Actions', render: r => (
                <div className="flex gap-2">
                    <button onClick={() => { setForm({ ...r, weeklyOffs: r.weeklyOffs || [] }); setEditId(r._id); setShowModal(true); }} className="text-blue-500 text-sm">Edit</button>
                    <button onClick={async () => { if (confirm('Delete?')) { await api.delete(`/scheduling/shifts/${r._id}`); fetchShifts(); } }} className="text-red-500 text-sm">Delete</button>
                </div>
            )
        }
    ];

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Shift Management</h1>
                <button onClick={() => { setEditId(null); setForm({ name: '', type: 'fixed', startTime: '09:00', endTime: '18:00', gracePeriod: 15, breakDuration: 60, weeklyOffs: [0, 6] }); setShowModal(true); }} className="btn-primary">+ Add Shift</button>
            </div>
            <DataTable columns={columns} data={shifts} />
            <Modal isOpen={showModal} onClose={() => setShowModal(false)} title={editId ? 'Edit Shift' : 'Add Shift'}>
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div><label className="block text-sm font-medium mb-1">Name</label><input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="input-field" required /></div>
                    <div><label className="block text-sm font-medium mb-1">Type</label>
                        <select value={form.type} onChange={e => setForm({ ...form, type: e.target.value })} className="input-field">
                            <option value="fixed">Fixed</option><option value="flexible">Flexible</option><option value="rotational">Rotational</option>
                        </select></div>
                    <div className="grid grid-cols-2 gap-4">
                        <div><label className="block text-sm font-medium mb-1">Start</label><input type="time" value={form.startTime} onChange={e => setForm({ ...form, startTime: e.target.value })} className="input-field" /></div>
                        <div><label className="block text-sm font-medium mb-1">End</label><input type="time" value={form.endTime} onChange={e => setForm({ ...form, endTime: e.target.value })} className="input-field" /></div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div><label className="block text-sm font-medium mb-1">Grace (min)</label><input type="number" value={form.gracePeriod} onChange={e => setForm({ ...form, gracePeriod: parseInt(e.target.value) })} className="input-field" /></div>
                        <div><label className="block text-sm font-medium mb-1">Break (min)</label><input type="number" value={form.breakDuration} onChange={e => setForm({ ...form, breakDuration: parseInt(e.target.value) })} className="input-field" /></div>
                    </div>
                    <div className="flex gap-3 pt-2"><button type="submit" className="btn-primary">Save</button><button type="button" onClick={() => setShowModal(false)} className="btn-secondary">Cancel</button></div>
                </form>
            </Modal>
        </div>
    );
}
