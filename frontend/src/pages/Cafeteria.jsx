import { useState, useEffect } from 'react';
import api from '../services/api';
import DataTable from '../components/DataTable';
import { SkeletonTable } from '../components/Skeleton';
import { useToast } from '../components/Toast';
import Modal from '../components/Modal';
import { useAuth } from '../context/AuthContext';

export default function Cafeteria() {
    const [menus, setMenus] = useState([]);
    const [myBookings, setMyBookings] = useState([]);
    const [adminBookings, setAdminBookings] = useState([]);
    const [adminSummary, setAdminSummary] = useState(null);
    const [kitchenSummary, setKitchenSummary] = useState([]);
    const [loading, setLoading] = useState(true);
    const [tab, setTab] = useState('menu');
    const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
    const [selectedMenus, setSelectedMenus] = useState([]); // For bulk booking
    const [submittingBulk, setSubmittingBulk] = useState(false);

    // Admin menu modal
    const [menuModal, setMenuModal] = useState({ isOpen: false, data: { date: '', mealType: 'Lunch', items: [{ name: '', isVegetarian: true }] } });

    const toast = useToast();
    const { user } = useAuth();

    const isAdminOrHR = ['Super Admin', 'Admin', 'HR'].includes(user?.role?.name);

    const fetchAll = async () => {
        setLoading(true);
        try {
            const [menusRes, myBookingsRes] = await Promise.all([
                api.get('/cafeteria/menus'),
                api.get('/cafeteria/bookings/me')
            ]);
            setMenus(menusRes.data || []);
            setMyBookings(myBookingsRes.data || []);

            if (isAdminOrHR && tab === 'admin') {
                fetchAdminBookings();
            }
        } catch (e) { toast.error('Failed to load cafeteria data'); }
        finally { setLoading(false); }
    };

    useEffect(() => {
        fetchAll();
    }, [tab]);

    const fetchAdminBookings = async () => {
        try {
            const [bRes, kRes] = await Promise.all([
                api.get(`/cafeteria/bookings?date=${selectedDate}`),
                api.get(`/cafeteria/kitchen-summary?from=${selectedDate}`)
            ]);
            setAdminBookings(bRes.data.bookings || []);
            setAdminSummary(bRes.data.summary);
            setKitchenSummary(kRes.data || []);
        } catch (e) { toast.error('Failed to load daily bookings'); }
    };

    useEffect(() => {
        if (tab === 'admin' && isAdminOrHR) fetchAdminBookings();
    }, [selectedDate]);

    const handleBookMeal = async (menuId) => {
        try {
            await api.post('/cafeteria/bookings', { menuId });
            toast.success('Meal booked successfully!');
            fetchAll();
        } catch (e) { toast.error(e.response?.data?.message || 'Failed to book meal'); }
    };

    const handleCancelBooking = async (id) => {
        if (!window.confirm('Are you sure you want to cancel this booking?')) return;
        try {
            await api.post(`/cafeteria/bookings/${id}/cancel`);
            toast.success('Booking cancelled');
            fetchAll();
        } catch (e) { toast.error(e.response?.data?.message || 'Failed to cancel booking'); }
    };

    const handleConsumeMeal = async (token) => {
        try {
            await api.post('/cafeteria/bookings/consume', { token });
            toast.success('Token verified and meal consumed!');
            if (tab === 'admin') fetchAdminBookings();
            else fetchAll();
        } catch (e) { toast.error(e.response?.data?.message || 'Failed to consume meal'); }
    };

    const handleSaveMenu = async (e) => {
        e.preventDefault();
        try {
            const items = menuModal.data.items.filter(i => i.name.trim());
            if (items.length === 0) {
                toast.error('Please add at least one valid item');
                return;
            }
            await api.post('/cafeteria/menus', {
                date: menuModal.data.date,
                mealType: menuModal.data.mealType,
                items
            });
            toast.success('Menu saved!');
            setMenuModal({ isOpen: false, data: { date: '', mealType: 'Lunch', items: [{ name: '', isVegetarian: true }] } });
            fetchAll();
        } catch (e) { toast.error('Failed to save menu'); }
    };

    const handleDeleteMenu = async (id) => {
        if (!window.confirm('Are you sure you want to delete this menu?')) return;
        try {
            await api.delete(`/cafeteria/menus/${id}`);
            toast.success('Menu deleted');
            fetchAll();
        } catch (e) { toast.error('Failed to delete menu'); }
    };

    const handleBulkBook = async () => {
        if (selectedMenus.length === 0) return;
        setSubmittingBulk(true);
        try {
            const { data } = await api.post('/cafeteria/bookings/bulk', { menuIds: selectedMenus });
            toast.success(`Successfully booked ${data.successful} meals!`);
            setSelectedMenus([]);
            fetchAll();
        } catch (e) { toast.error('Bulk booking failed'); }
        finally { setSubmittingBulk(false); }
    };

    const toggleMenuSelection = (id) => {
        setSelectedMenus(prev => prev.includes(id) ? prev.filter(mid => mid !== id) : [...prev, id]);
    };

    const myBookingsColumns = [
        { header: 'Date', render: r => new Date(r.date).toLocaleDateString() },
        { header: 'Meal Type', render: r => r.menu?.mealType || 'N/A' },
        { header: 'Token', render: r => <span className="font-mono bg-gray-100 dark:bg-gray-800 px-2 py-1 rounded text-lg font-bold tracking-wider">{r.token}</span> },
        {
            header: 'Status', render: r => {
                const c = { booked: 'bg-blue-100 text-blue-700', consumed: 'bg-green-100 text-green-700', cancelled: 'bg-red-100 text-red-700' };
                return <span className={`px-2 py-1 rounded-full text-xs font-medium ${c[r.status]}`}>{r.status}</span>;
            }
        },
        {
            header: 'Action', render: r => 
                r.status === 'booked' && new Date(r.date) >= todayDate ? 
                <button onClick={() => handleCancelBooking(r._id)} className="text-xs text-red-500 hover:underline">Cancel</button> : '-'
        }
    ];

    const adminBookingsColumns = [
        { header: 'Employee', render: r => r.employee?.userId?.name || 'N/A' },
        { header: 'Token', render: r => <span className="font-mono">{r.token}</span> },
        {
            header: 'Status', render: r => {
                const c = { booked: 'bg-blue-100 text-blue-700', consumed: 'bg-green-100 text-green-700', cancelled: 'bg-red-100 text-red-700' };
                return <span className={`px-2 py-1 rounded-full text-xs font-medium ${c[r.status]}`}>{r.status}</span>;
            }
        },
        {
            header: 'Action', render: r =>
                r.status === 'booked' ?
                    <button onClick={() => handleConsumeMeal(r.token)} className="text-xs btn-success px-2 py-1">Mark Consumed</button> :
                    (r.status === 'consumed' ? <span className="text-xs text-gray-500">at {new Date(r.consumedAt).toLocaleTimeString()}</span> : '-')
        }
    ];

    const todayDate = new Date();
    todayDate.setHours(0, 0, 0, 0);

    const activeTodayBooking = myBookings.find(b => {
        const d = new Date(b.date);
        d.setHours(0, 0, 0, 0);
        return d.getTime() === todayDate.getTime() && b.status === 'booked';
    });

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Cafeteria Hub</h1>
                {isAdminOrHR && tab === 'menu' && (
                    <button onClick={() => setMenuModal({ isOpen: true, data: { date: new Date().toISOString().split('T')[0], mealType: 'Lunch', items: [{ name: '', isVegetarian: true }] } })} className="btn-primary">
                        + Add / Edit Menu
                    </button>
                )}
            </div>

            {activeTodayBooking && (
                <div className="bg-gradient-to-br from-indigo-600 via-blue-600 to-cyan-500 rounded-2xl p-8 text-white shadow-xl relative overflow-hidden group">
                    <div className="absolute top-0 right-0 -m-4 w-24 h-24 bg-white/10 rounded-full blur-2xl group-hover:scale-150 transition-transform duration-700"></div>
                    <div className="flex flex-col md:flex-row items-center justify-between gap-6 relative z-10">
                        <div className="text-center md:text-left">
                            <h2 className="text-3xl font-extrabold tracking-tight mb-1">Bon Appétit!</h2>
                            <p className="text-blue-100 opacity-90 max-w-sm">Your {activeTodayBooking.menu?.mealType || 'Lunch'} is booked for today. Present this token at the counter.</p>
                        </div>
                        <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl p-6 text-center min-w-[200px] shadow-inner">
                            <span className="text-[10px] uppercase tracking-[0.2em] text-cyan-200 font-bold mb-2 block">MEAL TOKEN</span>
                            <div className="font-mono text-4xl font-black flex items-center justify-center gap-1">
                                {activeTodayBooking.token.split('').map((char, i) => (
                                    <span key={i} className="bg-white text-blue-600 rounded px-1.5 shadow-sm transform hover:-translate-y-1 transition-transform">{char}</span>
                                ))}
                            </div>
                            <p className="text-[10px] text-blue-100 mt-2 italic font-medium opacity-75">Valid only for {new Date().toLocaleDateString()}</p>
                        </div>
                    </div>
                </div>
            )}

            <div className="flex gap-2">
                <button onClick={() => setTab('menu')} className={`px-4 py-2 rounded-lg text-sm font-medium ${tab === 'menu' ? 'bg-blue-600 text-white' : 'bg-gray-200 dark:bg-gray-800 text-gray-600'}`}>Menus</button>
                <button onClick={() => setTab('myBookings')} className={`px-4 py-2 rounded-lg text-sm font-medium ${tab === 'myBookings' ? 'bg-blue-600 text-white' : 'bg-gray-200 dark:bg-gray-800 text-gray-600'}`}>My Bookings</button>
                {isAdminOrHR && (
                    <button onClick={() => setTab('admin')} className={`px-4 py-2 rounded-lg text-sm font-medium ${tab === 'admin' ? 'bg-blue-600 text-white' : 'bg-gray-200 dark:bg-gray-800 text-gray-600'}`}>Admin View</button>
                )}
            </div>

            {loading ? <SkeletonTable /> : (
                <>
                    {tab === 'menu' && (
                        <div className="space-y-6">
                            {selectedMenus.length > 0 && (
                                <div className="sticky top-4 z-20 bg-blue-600/90 backdrop-blur-md border border-blue-400 rounded-xl p-4 flex items-center justify-between shadow-lg animate-in slide-in-from-top-4">
                                    <div className="text-white">
                                        <p className="font-bold">{selectedMenus.length} Menus Selected</p>
                                        <p className="text-xs opacity-80">Book all selected days at once</p>
                                    </div>
                                    <div className="flex gap-2">
                                        <button onClick={() => setSelectedMenus([])} className="px-4 py-2 bg-white/10 hover:bg-white/20 text-white rounded-lg text-sm transition font-medium">Clear</button>
                                        <button onClick={handleBulkBook} disabled={submittingBulk} className="px-6 py-2 bg-white text-blue-600 rounded-lg text-sm font-bold shadow-sm transition hover:bg-blue-50">
                                            {submittingBulk ? 'Booking...' : 'Confirm Bulk Booking'}
                                        </button>
                                    </div>
                                </div>
                            )}

                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                {menus.map(menu => {
                                    const menuDate = new Date(menu.date);
                                    const isPast = menuDate < todayDate;
                                    const hasBooked = myBookings.some(b => new Date(b.date).getTime() === menuDate.getTime() && b.status !== 'cancelled');
                                    const isSelected = selectedMenus.includes(menu._id);

                                    return (
                                        <div 
                                            key={menu._id} 
                                            className={`group relative card p-6 transition-all duration-300 curspr-pointer ${isPast ? 'opacity-50 grayscale' : 'hover:border-blue-500/50 hover:shadow-lg hover:shadow-blue-500/5 cursor-pointer'} ${isSelected ? 'ring-2 ring-blue-500 border-blue-500 bg-blue-50/50 dark:bg-blue-900/10' : ''}`}
                                            onClick={() => !isPast && !hasBooked && toggleMenuSelection(menu._id)}
                                        >
                                            <div className="flex justify-between items-start mb-4">
                                                <div>
                                                    <h3 className="text-lg font-bold text-gray-900 dark:text-white">{menuDate.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</h3>
                                                    <span className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">{menu.mealType}</span>
                                                </div>
                                                <div className="flex gap-2">
                                                    {isAdminOrHR && (
                                                        <div className="flex gap-1">
                                                            <button 
                                                                onClick={(e) => { 
                                                                    e.stopPropagation(); 
                                                                    setMenuModal({ 
                                                                        isOpen: true, 
                                                                        data: { 
                                                                            date: new Date(menu.date).toISOString().split('T')[0], 
                                                                            mealType: menu.mealType, 
                                                                            items: menu.items 
                                                                        } 
                                                                    }); 
                                                                }} 
                                                                className="p-1.5 text-gray-400 hover:text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition"
                                                                title="Edit Menu"
                                                            >
                                                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
                                                            </button>
                                                            <button 
                                                                onClick={(e) => { e.stopPropagation(); handleDeleteMenu(menu._id); }} 
                                                                className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition"
                                                                title="Delete Menu"
                                                            >
                                                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                                                            </button>
                                                        </div>
                                                    )}
                                                    {hasBooked && (
                                                        <span className="flex items-center gap-1 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 text-[10px] font-bold px-2 py-0.5 rounded-full border border-green-200 dark:border-green-800">
                                                            <span className="w-1.5 h-1.5 rounded-full bg-green-500"></span>
                                                            BOOKED
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                            <ul className="space-y-3 mb-6 min-h-[120px]">
                                                {menu.items.map((item, idx) => (
                                                    <li key={idx} className="flex items-center gap-2 group/item">
                                                        <div className={`w-2 h-2 rounded-full ${item.isVegetarian ? "bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.4)]" : "bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.4)]"}`}></div>
                                                        <span className="text-sm text-gray-600 dark:text-gray-300 group-hover/item:text-gray-900 dark:group-hover/item:text-white transition-colors">{item.name}</span>
                                                    </li>
                                                ))}
                                            </ul>
                                            
                                            {!isPast && !hasBooked && (
                                                <div className="flex items-center justify-between mt-auto pt-4 border-t border-gray-100 dark:border-gray-800">
                                                    <span className="text-[10px] text-gray-400 font-medium">Click card to select</span>
                                                    {isSelected ? (
                                                        <div className="text-blue-500"><svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" /></svg></div>
                                                    ) : (
                                                        <div className="w-6 h-6 rounded-full border-2 border-gray-300 dark:border-gray-600"></div>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                                {menus.length === 0 && <div className="col-span-full py-16 text-center bg-gray-50 dark:bg-gray-900/30 rounded-2xl border-2 border-dashed border-gray-200 dark:border-gray-800"><p className="text-gray-500 font-medium">No active menus for the current period.</p></div>}
                            </div>
                        </div>
                    )}

                    {tab === 'myBookings' && (
                        <DataTable columns={myBookingsColumns} data={myBookings} emptyMessage="You have no meal bookings" />
                    )}

                    {tab === 'admin' && isAdminOrHR && (
                        <div className="space-y-6">
                             <div className="flex gap-4 items-center mb-6">
                                <label className="font-medium">Select Date:</label>
                                <input type="date" value={selectedDate} onChange={e => setSelectedDate(e.target.value)} className="input-field max-w-xs" />
                                {adminSummary && (
                                    <div className="flex gap-4 ml-6 text-sm">
                                        <span className="bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 px-3 py-1 rounded-lg border border-blue-200 dark:border-blue-800">Total: <b>{adminSummary.total}</b></span>
                                        <span className="bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-300 px-3 py-1 rounded-lg border border-green-200 dark:border-green-800">Consumed: <b>{adminSummary.consumed}</b></span>
                                        <span className="bg-yellow-50 dark:bg-yellow-900/20 text-yellow-700 dark:text-yellow-300 px-3 py-1 rounded-lg border border-yellow-200 dark:border-yellow-800">Pending: <b>{adminSummary.pending}</b></span>
                                    </div>
                                )}
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="card p-4">
                                    <h4 className="text-sm font-bold text-gray-500 uppercase mb-4">Kitchen Prep Summary</h4>
                                    <div className="space-y-3">
                                        {kitchenSummary.length === 0 ? <p className="text-sm text-gray-400">No active bookings for kitchen to prep</p> : 
                                            kitchenSummary.map((s, i) => (
                                                <div key={i} className="flex justify-between items-center p-3 bg-gray-50 dark:bg-gray-800/50 rounded-xl border border-gray-100 dark:border-gray-800">
                                                    <div>
                                                        <p className="font-bold text-gray-900 dark:text-white uppercase text-xs tracking-wider">{s._id.mealType}</p>
                                                        <p className="text-[10px] text-gray-400 font-medium">{new Date(s._id.date).toLocaleDateString()}</p>
                                                    </div>
                                                    <div className="flex flex-col items-end">
                                                        <span className="text-2xl font-black text-blue-600">{s.count}</span>
                                                        <span className="text-[10px] text-gray-400 uppercase font-bold">Portions</span>
                                                    </div>
                                                </div>
                                            ))
                                        }
                                    </div>
                                </div>
                                <div className="card p-4">
                                    <h4 className="text-sm font-bold text-gray-500 uppercase mb-4">Detailed Daily Logs</h4>
                                    <DataTable columns={adminBookingsColumns} data={adminBookings} emptyMessage="No bookings for this date" />
                                </div>
                            </div>
                        </div>
                    )}
                </>
            )}

            <Modal isOpen={menuModal.isOpen} onClose={() => setMenuModal({ isOpen: false, data: { date: '', mealType: 'Lunch', items: [{ name: '', isVegetarian: true }] } })} title="Manage Menu">
                <form onSubmit={handleSaveMenu} className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                        <div><label className="block text-sm font-medium mb-1">Date *</label><input type="date" value={menuModal.data.date} onChange={e => setMenuModal(prev => ({ ...prev, data: { ...prev.data, date: e.target.value } }))} className="input-field" required /></div>
                        <div><label className="block text-sm font-medium mb-1">Meal Type</label>
                            <select value={menuModal.data.mealType} onChange={e => setMenuModal(prev => ({ ...prev, data: { ...prev.data, mealType: e.target.value } }))} className="input-field">
                                <option>Breakfast</option><option>Lunch</option><option>Dinner</option><option>Snacks</option>
                            </select></div>
                    </div>
                    <div>
                        <label className="block text-sm font-medium mb-2">Menu Items</label>
                        <div className="space-y-2 max-h-60 overflow-y-auto pr-2 custom-scrollbar">
                            {menuModal.data.items.map((item, index) => (
                                <div key={index} className="flex items-center gap-3">
                                    <input 
                                        type="text" 
                                        placeholder="Item name (e.g., Paneer Tikka)" 
                                        value={item.name} 
                                        onChange={e => {
                                            const newItems = [...menuModal.data.items];
                                            newItems[index].name = e.target.value;
                                            setMenuModal(prev => ({ ...prev, data: { ...prev.data, items: newItems } }));
                                        }} 
                                        className="input-field flex-1" 
                                        required
                                    />
                                    <label className="flex items-center gap-2 text-sm cursor-pointer whitespace-nowrap bg-gray-50 dark:bg-gray-800/50 px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 hover:border-blue-300 transition">
                                        <input 
                                            type="checkbox" 
                                            checked={item.isVegetarian}
                                            onChange={e => {
                                                const newItems = [...menuModal.data.items];
                                                newItems[index].isVegetarian = e.target.checked;
                                                setMenuModal(prev => ({ ...prev, data: { ...prev.data, items: newItems } }));
                                            }}
                                            className="rounded text-green-500 w-4 h-4"
                                        />
                                        <span className={item.isVegetarian ? "text-green-600 dark:text-green-400 font-bold" : "text-red-500 font-bold"}>
                                            {item.isVegetarian ? "🟩 Veg" : "🟥 Non-Veg"}
                                        </span>
                                    </label>
                                    {menuModal.data.items.length > 1 && (
                                        <button 
                                            type="button" 
                                            onClick={() => {
                                                const newItems = menuModal.data.items.filter((_, i) => i !== index);
                                                setMenuModal(prev => ({ ...prev, data: { ...prev.data, items: newItems } }));
                                            }} 
                                            className="p-2 text-red-500 bg-red-50 hover:bg-red-100 dark:bg-red-900/20 dark:hover:bg-red-900/40 rounded-xl transition font-bold"
                                            title="Remove Item"
                                        >
                                            ✕
                                        </button>
                                    )}
                                </div>
                            ))}
                        </div>
                        <button 
                            type="button" 
                            onClick={() => {
                                setMenuModal(prev => ({ ...prev, data: { ...prev.data, items: [...prev.data.items, { name: '', isVegetarian: true }] } }));
                            }} 
                            className="mt-3 text-sm font-bold text-blue-600 dark:text-blue-400 hover:text-blue-700 flex items-center gap-1 bg-blue-50 dark:bg-blue-900/10 px-3 py-2 rounded-lg transition"
                        >
                            + Add another item
                        </button>
                    </div>
                    <div className="flex gap-3 justify-end pt-4 border-t border-gray-100 dark:border-gray-800">
                        <button type="button" onClick={() => setMenuModal({ isOpen: false, data: { date: '', mealType: 'Lunch', items: [{ name: '', isVegetarian: true }] } })} className="btn-secondary">Cancel</button>
                        <button type="submit" className="btn-primary">Save Menu</button>
                    </div>
                </form>
            </Modal>
        </div>
    );
}
