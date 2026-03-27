import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

export const useAuth = () => {
    const ctx = useContext(AuthContext);
    if (!ctx) throw new Error('useAuth must be used within AuthProvider');
    return ctx;
};

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(() => {
        const saved = sessionStorage.getItem('user');
        return saved ? JSON.parse(saved) : null;
    });
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const token = sessionStorage.getItem('accessToken');
        if (token && !user) {
            api.get('/auth/me')
                .then(({ data }) => { setUser(data); sessionStorage.setItem('user', JSON.stringify(data)); })
                .catch(() => { sessionStorage.clear(); setUser(null); })
                .finally(() => setLoading(false));
        } else {
            setLoading(false);
        }
    }, []);

    const login = useCallback(async (email, password) => {
        const { data } = await api.post('/auth/login', { email, password });
        sessionStorage.setItem('accessToken', data.accessToken);
        sessionStorage.setItem('refreshToken', data.refreshToken);
        sessionStorage.setItem('user', JSON.stringify(data.user));
        setUser(data.user);
        return data;
    }, []);

    const register = useCallback(async (name, email, password, roleName) => {
        const { data } = await api.post('/auth/register', { name, email, password, roleName });
        return data;
    }, []);

    const logout = useCallback(async () => {
        try {
            const refreshToken = sessionStorage.getItem('refreshToken');
            await api.post('/auth/logout', { refreshToken });
        } catch (e) { /* ignore */ }
        sessionStorage.clear();
        setUser(null);
    }, []);

    const hasRole = useCallback((...roles) => {
        if (!user?.role) return false;
        return roles.includes(user.role.name);
    }, [user]);

    const hasPermission = useCallback((perm) => {
        if (!user?.role) return false;
        if (user.role.name === 'Super Admin') return true;
        return user.role.permissions?.includes(perm);
    }, [user]);

    return (
        <AuthContext.Provider value={{ user, loading, login, register, logout, hasRole, hasPermission, setUser }}>
            {children}
        </AuthContext.Provider>
    );
};
