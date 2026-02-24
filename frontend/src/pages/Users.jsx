import { useState, useEffect } from 'react';
import api from '../services/api';
import DataTable from '../components/DataTable';
import Modal from '../components/Modal';
import { SkeletonTable } from '../components/Skeleton';
import { useToast } from '../components/Toast';

export default function Users() {
    const [users, setUsers] = useState([]);
    const [roles, setRoles] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [form, setForm] = useState({ name: '', email: '', password: '', roleName: 'Employee' });
    const [editId, setEditId] = useState(null);
    const [search, setSearch] = useState('');
    const toast = useToast();

    const fetchUsers = async () => {
        try {
            const [usersRes, rolesRes] = await Promise.all([api.get(`/users?search=${search}`), api.get('/users/roles')]);
            setUsers(usersRes.data.users || []);
            setRoles(rolesRes.data || []);
        } catch (e) { toast.error('Failed to load users'); }
        finally { setLoading(false); }
    };
    useEffect(() => { fetchUsers(); }, [search]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.name || !form.email) { toast.error('Name and email required'); return; }
        try {
            if (editId) {
                await api.put(`/users/${editId}`, form);
                toast.success('User updated');
            } else {
                if (!form.password) { toast.error('Password required'); return; }
                await api.post('/users', form);
                toast.success('User created');
            }
            setShowModal(false); setForm({ name: '', email: '', password: '', roleName: 'Employee' }); setEditId(null);
            fetchUsers();
        } catch (e) { toast.error(e.response?.data?.message || 'Error'); }
    };

    const handleEdit = (user) => {
        setForm({ name: user.name, email: user.email, password: '', roleName: user.role?.name || 'Employee' });
        setEditId(user._id); setShowModal(true);
    };

    const handleDelete = async (id) => {
        if (!confirm('Deactivate this user?')) return;
        try { await api.delete(`/users/${id}`); toast.success('User deactivated'); fetchUsers(); }
        catch (e) { toast.error('Failed'); }
    };

    const columns = [
        { header: 'Name', accessor: 'name' },
        { header: 'Email', accessor: 'email' },
        { header: 'Role', render: r => <span className="px-2 py-1 rounded-full text-xs font-medium bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400">{r.role?.name}</span> },
        { header: 'Status', render: r => <span className={`px-2 py-1 rounded-full text-xs font-medium ${r.isActive ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400' : 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400'}`}>{r.isActive ? 'Active' : 'Inactive'}</span> },
        {
            header: 'Actions', render: r => (
                <div className="flex gap-2">
                    <button onClick={() => handleEdit(r)} className="text-blue-500 hover:text-blue-400 text-sm">Edit</button>
                    <button onClick={() => handleDelete(r._id)} className="text-red-500 hover:text-red-400 text-sm">Delete</button>
                </div>
            )
        }
    ];

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <h1 className="text-2xl font-bold text-gray-900 dark:text-white">User Management</h1>
                <button onClick={() => { setEditId(null); setForm({ name: '', email: '', password: '', roleName: 'Employee' }); setShowModal(true); }} className="btn-primary">+ Add User</button>
            </div>
            <input type="text" placeholder="Search users..." value={search} onChange={e => setSearch(e.target.value)} className="input-field max-w-md" />
            {loading ? <SkeletonTable /> : <DataTable columns={columns} data={users} />}
            <Modal isOpen={showModal} onClose={() => setShowModal(false)} title={editId ? 'Edit User' : 'Create User'}>
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div><label className="block text-sm font-medium mb-1">Name</label><input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="input-field" required /></div>
                    <div><label className="block text-sm font-medium mb-1">Email</label><input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} className="input-field" required /></div>
                    <div><label className="block text-sm font-medium mb-1">Password {editId && '(leave blank to keep)'}</label><input type="password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} className="input-field" /></div>
                    <div><label className="block text-sm font-medium mb-1">Role</label>
                        <select value={form.roleName} onChange={e => setForm({ ...form, roleName: e.target.value })} className="input-field">
                            {roles.map(r => <option key={r._id} value={r.name}>{r.name}</option>)}
                        </select>
                    </div>
                    <div className="flex gap-3 pt-2"><button type="submit" className="btn-primary">Save</button><button type="button" onClick={() => setShowModal(false)} className="btn-secondary">Cancel</button></div>
                </form>
            </Modal>
        </div>
    );
}
