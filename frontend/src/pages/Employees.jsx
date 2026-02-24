import { useState, useEffect } from 'react';
import api from '../services/api';
import DataTable from '../components/DataTable';
import Modal from '../components/Modal';
import { SkeletonTable } from '../components/Skeleton';
import { useToast } from '../components/Toast';

export default function Employees() {
    const [employees, setEmployees] = useState([]);
    const [users, setUsers] = useState([]);
    const [shifts, setShifts] = useState([]);
    const [zones, setZones] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [form, setForm] = useState({ userId: '', employeeId: '', department: '', designation: '', shift: '', accessZones: [], phone: '' });
    const [editId, setEditId] = useState(null);
    const toast = useToast();

    const fetchData = async () => {
        try {
            const [empRes, userRes, shiftRes, zoneRes] = await Promise.all([
                api.get('/employees'), api.get('/users'), api.get('/scheduling/shifts'), api.get('/access/zones')
            ]);
            setEmployees(empRes.data.employees || []);
            setUsers(userRes.data.users || []);
            setShifts(shiftRes.data || []);
            setZones(zoneRes.data || []);
        } catch (e) { toast.error('Failed to load data'); }
        finally { setLoading(false); }
    };
    useEffect(() => { fetchData(); }, []);

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            if (editId) { await api.put(`/employees/${editId}`, form); toast.success('Employee updated'); }
            else { await api.post('/employees', form); toast.success('Employee created'); }
            setShowModal(false); setEditId(null); fetchData();
        } catch (e) { toast.error(e.response?.data?.message || 'Error'); }
    };

    const columns = [
        { header: 'Emp ID', accessor: 'employeeId' },
        { header: 'Name', render: r => r.userId?.name || 'N/A' },
        { header: 'Email', render: r => r.userId?.email || 'N/A' },
        { header: 'Department', accessor: 'department' },
        { header: 'Designation', accessor: 'designation' },
        { header: 'Shift', render: r => r.shift?.name || 'None' },
        {
            header: 'Actions', render: r => (
                <div className="flex gap-2">
                    <button onClick={() => { setForm({ userId: r.userId?._id, employeeId: r.employeeId, department: r.department, designation: r.designation, shift: r.shift?._id || '', accessZones: r.accessZones?.map(z => z._id) || [], phone: r.phone || '' }); setEditId(r._id); setShowModal(true); }} className="text-blue-500 hover:text-blue-400 text-sm">Edit</button>
                    <button onClick={async () => { if (confirm('Delete?')) { await api.delete(`/employees/${r._id}`); fetchData(); } }} className="text-red-500 hover:text-red-400 text-sm">Delete</button>
                </div>
            )
        }
    ];

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Employee Management</h1>
                <button onClick={() => { setEditId(null); setForm({ userId: '', employeeId: '', department: '', designation: '', shift: '', accessZones: [], phone: '' }); setShowModal(true); }} className="btn-primary">+ Add Employee</button>
            </div>
            {loading ? <SkeletonTable /> : <DataTable columns={columns} data={employees} />}
            <Modal isOpen={showModal} onClose={() => setShowModal(false)} title={editId ? 'Edit Employee' : 'Add Employee'} size="lg">
                <form onSubmit={handleSubmit} className="space-y-4">
                    {!editId && <div><label className="block text-sm font-medium mb-1">User</label>
                        <select value={form.userId} onChange={e => setForm({ ...form, userId: e.target.value })} className="input-field" required>
                            <option value="">Select user</option>{users.map(u => <option key={u._id} value={u._id}>{u.name} ({u.email})</option>)}
                        </select></div>}
                    <div className="grid grid-cols-2 gap-4">
                        <div><label className="block text-sm font-medium mb-1">Employee ID</label><input value={form.employeeId} onChange={e => setForm({ ...form, employeeId: e.target.value })} className="input-field" required readOnly={!!editId} /></div>
                        <div><label className="block text-sm font-medium mb-1">Phone</label><input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} className="input-field" /></div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div><label className="block text-sm font-medium mb-1">Department</label><input value={form.department} onChange={e => setForm({ ...form, department: e.target.value })} className="input-field" required /></div>
                        <div><label className="block text-sm font-medium mb-1">Designation</label><input value={form.designation} onChange={e => setForm({ ...form, designation: e.target.value })} className="input-field" required /></div>
                    </div>
                    <div><label className="block text-sm font-medium mb-1">Shift</label>
                        <select value={form.shift} onChange={e => setForm({ ...form, shift: e.target.value })} className="input-field">
                            <option value="">No shift</option>{shifts.map(s => <option key={s._id} value={s._id}>{s.name} ({s.startTime}-{s.endTime})</option>)}
                        </select></div>
                    <div className="flex gap-3 pt-2"><button type="submit" className="btn-primary">Save</button><button type="button" onClick={() => setShowModal(false)} className="btn-secondary">Cancel</button></div>
                </form>
            </Modal>
        </div>
    );
}
