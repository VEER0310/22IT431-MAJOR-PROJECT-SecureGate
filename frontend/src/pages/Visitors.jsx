import { useState, useEffect } from 'react';
import api from '../services/api';
import DataTable from '../components/DataTable';
import Modal from '../components/Modal';
import { SkeletonTable } from '../components/Skeleton';
import { useToast } from '../components/Toast';

export default function Visitors() {
    const [visitors, setVisitors] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [form, setForm] = useState({ name: '', phone: '', email: '', company: '', idType: 'Other', idNumber: '' });
    const [search, setSearch] = useState('');
    const toast = useToast();

    const fetchVisitors = async () => {
        try { const { data } = await api.get(`/visitors?search=${search}`); setVisitors(data.visitors || []); }
        catch (e) { toast.error('Failed to load visitors'); } finally { setLoading(false); }
    };
    useEffect(() => { fetchVisitors(); }, [search]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        try { await api.post('/visitors', form); toast.success('Visitor created'); setShowModal(false); setForm({ name: '', phone: '', email: '', company: '', idType: 'Other', idNumber: '' }); fetchVisitors(); }
        catch (e) { toast.error(e.response?.data?.message || 'Error'); }
    };

    const toggleBlacklist = async (id, reason) => {
        try { await api.put(`/visitors/${id}/blacklist`, { reason: reason || 'Security concern' }); toast.success('Updated'); fetchVisitors(); }
        catch (e) { toast.error('Failed'); }
    };

    const columns = [
        { header: 'Name', accessor: 'name' },
        { header: 'Phone', accessor: 'phone' },
        { header: 'Email', render: r => r.email || '-' },
        { header: 'Company', render: r => r.company || '-' },
        { header: 'Visits', render: r => r.visitHistory?.length || 0 },
        {
            header: 'Status', render: r => r.isBlacklisted ?
                <span className="px-2 py-1 rounded-full text-xs font-medium bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400">Blacklisted</span> :
                <span className="px-2 py-1 rounded-full text-xs font-medium bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400">Active</span>
        },
        {
            header: 'Actions', render: r => (
                <button onClick={() => toggleBlacklist(r._id)} className={`text-sm ${r.isBlacklisted ? 'text-green-500' : 'text-red-500'}`}>
                    {r.isBlacklisted ? 'Unblock' : 'Blacklist'}
                </button>
            )
        }
    ];

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Visitor Management</h1>
                <button onClick={() => setShowModal(true)} className="btn-primary">+ Add Visitor</button>
            </div>
            <input type="text" placeholder="Search visitors..." value={search} onChange={e => setSearch(e.target.value)} className="input-field max-w-md" />
            {loading ? <SkeletonTable /> : <DataTable columns={columns} data={visitors} />}
            <Modal isOpen={showModal} onClose={() => setShowModal(false)} title="Add Visitor">
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                        <div><label className="block text-sm font-medium mb-1">Name *</label><input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="input-field" required /></div>
                        <div><label className="block text-sm font-medium mb-1">Phone *</label><input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} className="input-field" required /></div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div><label className="block text-sm font-medium mb-1">Email</label><input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} className="input-field" /></div>
                        <div><label className="block text-sm font-medium mb-1">Company</label><input value={form.company} onChange={e => setForm({ ...form, company: e.target.value })} className="input-field" /></div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div><label className="block text-sm font-medium mb-1">ID Type</label>
                            <select value={form.idType} onChange={e => setForm({ ...form, idType: e.target.value })} className="input-field">
                                {['Aadhar', 'PAN', 'Driving License', 'Passport', 'Other'].map(t => <option key={t}>{t}</option>)}
                            </select></div>
                        <div><label className="block text-sm font-medium mb-1">ID Number</label><input value={form.idNumber} onChange={e => setForm({ ...form, idNumber: e.target.value })} className="input-field" /></div>
                    </div>
                    <div className="flex gap-3 pt-2"><button type="submit" className="btn-primary">Save</button><button type="button" onClick={() => setShowModal(false)} className="btn-secondary">Cancel</button></div>
                </form>
            </Modal>
        </div>
    );
}
