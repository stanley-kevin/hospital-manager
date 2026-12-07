import { createContext, useContext, useState, useCallback } from 'react';
import { CheckIcon, AlertIcon, XIcon } from './Icons';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
    const [toasts, setToasts] = useState([]);

    const dismissToast = useCallback((id) => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
    }, []);

    const showToast = useCallback((message, type = 'info', duration = 4000) => {
        const id = Date.now() + Math.random();
        setToasts((prev) => [...prev, { id, message, type }]);
        if (duration > 0) {
            setTimeout(() => {
                setToasts((prev) => prev.filter((t) => t.id !== id));
            }, duration);
        }
    }, []);

    return (
        <ToastContext.Provider value={{ showToast, dismissToast }}>
            {children}
            {toasts.length > 0 && (
                <div className="toast-container" role="region" aria-label="Notifications" aria-live="polite">
                    {toasts.map((t) => (
                        <div key={t.id} className={`toast toast--${t.type}`} role="status">
                            <span className="toast-icon">
                                {t.type === 'success' ? <CheckIcon size={16} /> : <AlertIcon size={16} />}
                            </span>
                            <span className="toast-message">{t.message}</span>
                            <button
                                type="button"
                                className="toast-close"
                                onClick={() => dismissToast(t.id)}
                                aria-label="Dismiss notification"
                            >
                                <XIcon size={14} />
                            </button>
                        </div>
                    ))}
                </div>
            )}
        </ToastContext.Provider>
    );
}

export function useToast() {
    const ctx = useContext(ToastContext);
    if (!ctx) throw new Error('useToast must be used inside ToastProvider');
    return ctx;
}
