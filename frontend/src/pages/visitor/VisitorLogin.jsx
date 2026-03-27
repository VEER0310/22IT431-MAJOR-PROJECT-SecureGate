import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';

export default function VisitorLogin() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();
    const { setUser } = useAuth();

    const handleLogin = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            const { data } = await api.post('/visitor/auth/login', { email, password });
            sessionStorage.setItem('accessToken', data.accessToken);
            sessionStorage.setItem('refreshToken', data.refreshToken);
            sessionStorage.setItem('user', JSON.stringify(data.user));
            setUser(data.user);
            toast.success(`Welcome back, ${data.user.name}!`);
            navigate('/visitor/dashboard');
        } catch (error) {
            toast.error(error.response?.data?.message || 'Login failed');
        } finally { setLoading(false); }
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-gray-950 via-blue-950 to-gray-950 flex items-center justify-center p-4">
            <div className="w-full max-w-md">
                <div className="text-center mb-8">
                    <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-r from-blue-500 to-cyan-400 mb-4">
                        <svg className="w-8 h-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
                    </div>
                    <h1 className="text-3xl font-bold text-white">Visitor Portal</h1>
                    <p className="text-gray-400 mt-1">SecureGate Self-Service</p>
                </div>

                <form onSubmit={handleLogin} className="bg-gray-900/70 backdrop-blur-xl border border-gray-800 rounded-2xl p-8 space-y-5 shadow-2xl">
                    <div>
                        <label className="block text-sm font-medium text-gray-300 mb-1">Email</label>
                        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required
                            className="w-full bg-gray-800/60 border border-gray-700 rounded-lg px-4 py-3 text-white placeholder-gray-500 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none" placeholder="visitor@securegate.com" />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-300 mb-1">Password</label>
                        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required
                            className="w-full bg-gray-800/60 border border-gray-700 rounded-lg px-4 py-3 text-white placeholder-gray-500 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none" placeholder="••••••••" />
                    </div>
                    <button type="submit" disabled={loading}
                        className="w-full bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white py-3 rounded-lg font-semibold transition-all disabled:opacity-50 shadow-lg shadow-blue-500/25">
                        {loading ? 'Signing in...' : 'Sign In'}
                    </button>
                    <div className="flex justify-between text-sm text-gray-400">
                        <Link to="/visitor/register" className="hover:text-blue-400 transition">Create Account</Link>
                        <Link to="/visitor/forgot-password" className="hover:text-blue-400 transition">Forgot Password?</Link>
                    </div>
                    <div className="border-t border-gray-800 pt-4 text-center">
                        <Link to="/login" className="text-sm text-gray-500 hover:text-gray-300 transition">← Employee / Admin Login</Link>
                    </div>
                </form>
            </div>
        </div>
    );
}
