import { useState, useEffect, createContext, useContext, useCallback } from 'react';

const ToastContext = createContext(null);
let toastId = 0;

export const useToast = () => {
    const ctx = useContext(ToastContext);
    if (!ctx) throw new Error('useToast must be used within ToastProvider');
    return ctx;
};

export const ToastProvider = ({ children }) => {
    const [toasts, setToasts] = useState([]);

    const addToast = useCallback((message, type = 'info', duration = 4000) => {
        const id = ++toastId;
        setToasts(prev => [...prev, { id, message, type, exiting: false }]);
        setTimeout(() => {
            setToasts(prev => prev.map(t => t.id === id ? { ...t, exiting: true } : t));
            setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 300);
        }, duration);
    }, []);

    const success = useCallback((msg) => addToast(msg, 'success'), [addToast]);
    const error = useCallback((msg) => addToast(msg, 'error'), [addToast]);
    const warning = useCallback((msg) => addToast(msg, 'warning'), [addToast]);
    const info = useCallback((msg) => addToast(msg, 'info'), [addToast]);

    return (
        <ToastContext.Provider value={{ success, error, warning, info }}>
            {children}
            <div className="fixed top-4 right-4 z-[100] space-y-2 max-w-sm">
                {toasts.map(t => (
                    <div key={t.id}
                        className={`${t.exiting ? 'toast-exit' : 'toast-enter'} px-4 py-3 rounded-lg shadow-lg border flex items-center gap-3
              ${t.type === 'success' ? 'bg-emerald-50 dark:bg-emerald-900/30 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200' : ''}
              ${t.type === 'error' ? 'bg-red-50 dark:bg-red-900/30 border-red-200 dark:border-red-800 text-red-800 dark:text-red-200' : ''}
              ${t.type === 'warning' ? 'bg-amber-50 dark:bg-amber-900/30 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200' : ''}
              ${t.type === 'info' ? 'bg-blue-50 dark:bg-blue-900/30 border-blue-200 dark:border-blue-800 text-blue-800 dark:text-blue-200' : ''}`}>
                        <span className="text-lg">
                            {t.type === 'success' && '✅'}{t.type === 'error' && '❌'}{t.type === 'warning' && '⚠️'}{t.type === 'info' && 'ℹ️'}
                        </span>
                        <span className="text-sm font-medium">{t.message}</span>
                    </div>
                ))}
            </div>
        </ToastContext.Provider>
    );
};
