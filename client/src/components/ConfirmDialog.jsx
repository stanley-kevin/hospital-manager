import { useEffect } from 'react';
import { AlertIcon, XIcon } from './Icons';

export default function ConfirmDialog({
    isOpen,
    title = 'Confirm Action',
    message,
    confirmLabel = 'Confirm',
    cancelLabel = 'Cancel',
    variant = 'danger',
    loading = false,
    onConfirm,
    onCancel,
}) {
    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (e) => {
            if (e.key === 'Escape' && !loading) onCancel();
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [isOpen, loading, onCancel]);

    if (!isOpen) return null;

    return (
        <div className="modal" role="alertdialog" aria-modal="true" aria-labelledby="confirm-dialog-title">
            <div className="modal-overlay" onClick={!loading ? onCancel : undefined} />
            <div className="modal-content confirm-dialog-card">
                <div className="modal-header">
                    <div className="confirm-dialog-title-wrap">
                        <span className={`confirm-dialog-badge confirm-dialog-badge--${variant}`}>
                            <AlertIcon size={18} />
                        </span>
                        <h3 id="confirm-dialog-title">{title}</h3>
                    </div>
                    <button
                        type="button"
                        className="modal-close"
                        onClick={onCancel}
                        disabled={loading}
                        aria-label="Close dialog"
                    >
                        <XIcon size={18} />
                    </button>
                </div>
                <p className="confirm-dialog-message">{message}</p>
                <div className="form-actions">
                    <button type="button" className="btn ghost" onClick={onCancel} disabled={loading}>
                        {cancelLabel}
                    </button>
                    <button
                        type="button"
                        className={`btn ${variant === 'danger' ? 'danger' : 'primary'}`}
                        onClick={onConfirm}
                        disabled={loading}
                    >
                        {loading ? 'Processing...' : confirmLabel}
                    </button>
                </div>
            </div>
        </div>
    );
}
