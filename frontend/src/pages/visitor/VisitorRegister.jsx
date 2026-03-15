import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api from '../../services/api';
import toast from 'react-hot-toast';

export default function VisitorRegister() {
    const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', company: '', designation: '', idType: 'Aadhar', idNumber: '' });
    const [step, setStep] = useState('form'); // form | otp | done
    const [otp, setOtp] = useState('');
    const [shownOtp, setShownOtp] = useState('');
    const [userId, setUserId] = useState('');
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();

    const handleRegister = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            const { data } = await api.post('/visitor/auth/register', form);
            setUserId(data.userId);
            setShownOtp(data.otp);
            setStep('otp');
            toast.success('Registration successful! Verify your email.');
        } catch (error) {
            toast.error(error.response?.data?.message || 'Registration failed');
        } finally { setLoading(false); }
    };

    const handleVerify = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            await api.post('/visitor/auth/verify-otp', { userId, otp });
            toast.success('Email verified successfully!');
            setStep('done');
            setTimeout(() => navigate('/visitor/login'), 2000);
        } catch (error) {
            toast.error(error.response?.data?.message || 'OTP verification failed');
        } finally { setLoading(false); }
    };

    const update = (field) => (e) => setForm(prev => ({ ...prev, [field]: e.target.value }));

    return (
        <div className="min-h-screen bg-gradient-to-br from-gray-950 via-blue-950 to-gray-950 flex items-center justify-center p-4">
            <div className="w-full max-w-lg">
                <div className="text-center mb-6">
                    <h1 className="text-3xl font-bold text-white">Visitor Registration</h1>
                    <p className="text-gray-400 mt-1">Create your SecureGate visitor account</p>
                </div>

                {step === 'form' && (
                    <form onSubmit={handleRegister} className="bg-gray-900/70 backdrop-blur-xl border border-gray-800 rounded-2xl p-8 space-y-4 shadow-2xl">
                        <div className="grid grid-cols-2 gap-4">
                            <div className="col-span-2">
                                <label className="block text-sm font-medium text-gray-300 mb-1">Full Name *</label>
                                <input type="text" value={form.name} onChange={update('name')} required className="w-full bg-gray-800/60 border border-gray-700 rounded-lg px-4 py-2.5 text-white placeholder-gray-500 focus:ring-2 focus:ring-blue-500 outline-none" placeholder="Rahul Sharma" />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-1">Email *</label>
                                <input type="email" value={form.email} onChange={update('email')} required className="w-full bg-gray-800/60 border border-gray-700 rounded-lg px-4 py-2.5 text-white placeholder-gray-500 focus:ring-2 focus:ring-blue-500 outline-none" placeholder="email@company.com" />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-1">Phone *</label>
                                <input type="text" value={form.phone} onChange={update('phone')} required className="w-full bg-gray-800/60 border border-gray-700 rounded-lg px-4 py-2.5 text-white placeholder-gray-500 focus:ring-2 focus:ring-blue-500 outline-none" placeholder="+91 9999900000" />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-1">Company</label>
                                <input type="text" value={form.company} onChange={update('company')} className="w-full bg-gray-800/60 border border-gray-700 rounded-lg px-4 py-2.5 text-white placeholder-gray-500 focus:ring-2 focus:ring-blue-500 outline-none" placeholder="TCS, Infosys..." />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-1">Designation</label>
                                <input type="text" value={form.designation} onChange={update('designation')} className="w-full bg-gray-800/60 border border-gray-700 rounded-lg px-4 py-2.5 text-white placeholder-gray-500 focus:ring-2 focus:ring-blue-500 outline-none" placeholder="Software Engineer" />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-1">ID Proof Type</label>
                                <select value={form.idType} onChange={update('idType')} className="w-full bg-gray-800/60 border border-gray-700 rounded-lg px-4 py-2.5 text-white focus:ring-2 focus:ring-blue-500 outline-none">
                                    <option value="Aadhar">Aadhar Card</option>
                                    <option value="PAN">PAN Card</option>
                                    <option value="Passport">Passport</option>
                                    <option value="Driving License">Driving License</option>
                                    <option value="Other">Other</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-1">ID Number</label>
                                <input type="text" value={form.idNumber} onChange={update('idNumber')} className="w-full bg-gray-800/60 border border-gray-700 rounded-lg px-4 py-2.5 text-white placeholder-gray-500 focus:ring-2 focus:ring-blue-500 outline-none" placeholder="XXXX-XXXX-XXXX" />
                            </div>
                            <div className="col-span-2">
                                <label className="block text-sm font-medium text-gray-300 mb-1">Password *</label>
                                <input type="password" value={form.password} onChange={update('password')} required minLength={6} className="w-full bg-gray-800/60 border border-gray-700 rounded-lg px-4 py-2.5 text-white placeholder-gray-500 focus:ring-2 focus:ring-blue-500 outline-none" placeholder="Min 6 characters" />
                            </div>
                        </div>
                        <button type="submit" disabled={loading} className="w-full bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white py-3 rounded-lg font-semibold transition-all disabled:opacity-50 shadow-lg shadow-blue-500/25">
                            {loading ? 'Registering...' : 'Create Account'}
                        </button>
                        <p className="text-center text-sm text-gray-400">Already have an account? <Link to="/visitor/login" className="text-blue-400 hover:text-blue-300">Sign In</Link></p>
                    </form>
                )}

                {step === 'otp' && (
                    <form onSubmit={handleVerify} className="bg-gray-900/70 backdrop-blur-xl border border-gray-800 rounded-2xl p-8 space-y-4 shadow-2xl">
                        <div className="bg-blue-900/30 border border-blue-700 rounded-lg p-4 text-center">
                            <p className="text-blue-300 text-sm">📧 DEMO MODE: Your OTP is shown below</p>
                            <p className="text-3xl font-mono font-bold text-white mt-2">{shownOtp}</p>
                            <p className="text-xs text-blue-400 mt-1">In production, this would be sent to your email</p>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-300 mb-1">Enter OTP</label>
                            <input type="text" value={otp} onChange={(e) => setOtp(e.target.value)} required maxLength={6}
                                className="w-full bg-gray-800/60 border border-gray-700 rounded-lg px-4 py-3 text-white text-center text-2xl font-mono tracking-widest focus:ring-2 focus:ring-blue-500 outline-none" placeholder="000000" />
                        </div>
                        <button type="submit" disabled={loading} className="w-full bg-gradient-to-r from-green-600 to-emerald-500 text-white py-3 rounded-lg font-semibold transition-all disabled:opacity-50">
                            {loading ? 'Verifying...' : 'Verify Email'}
                        </button>
                    </form>
                )}

                {step === 'done' && (
                    <div className="bg-gray-900/70 backdrop-blur-xl border border-green-800 rounded-2xl p-8 text-center shadow-2xl">
                        <div className="text-6xl mb-4">✅</div>
                        <h2 className="text-2xl font-bold text-white">Account Verified!</h2>
                        <p className="text-gray-400 mt-2">Redirecting to login...</p>
                    </div>
                )}
            </div>
        </div>
    );
}
