import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { PhoneIcon, AlertIcon } from './Icons';

const EMERGENCY_NUMBER = '+919994404779';

export default function EmergencyCall() {
    const { user } = useAuth();
    const [showConfirm, setShowConfirm] = useState(false);

    useEffect(() => {
        if (!showConfirm) return;
        const onKeyDown = (e) => {
            if (e.key === 'Escape') setShowConfirm(false);
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [showConfirm]);

    if (!user) return null;

    const handleConfirm = () => {
        setShowConfirm(false);
        window.location.href = `tel:${EMERGENCY_NUMBER}`;
    };

    return (
        <>
            <button
                type="button"
                id="emergency-call-btn"
                className="emergency-call-btn"
                onClick={() => setShowConfirm(true)}
                aria-label="Emergency Call"
            >
                <PhoneIcon size={16} />
                <span>Emergency Call</span>
            </button>

            {showConfirm && (
                <div className="emergency-overlay" role="dialog" aria-modal="true" aria-labelledby="emergency-dialog-title">
                    <div className="emergency-dialog">
                        <div className="emergency-dialog-icon">
                            <AlertIcon size={24} />
                        </div>
                        <h2 id="emergency-dialog-title">Emergency Call</h2>
                        <p>Do you want to call emergency support?</p>
                        <p className="emergency-number">{EMERGENCY_NUMBER}</p>
                        <div className="emergency-dialog-actions">
                            <button
                                type="button"
                                className="btn ghost"
                                onClick={() => setShowConfirm(false)}
                            >
                                Cancel
                            </button>
                            <a
                                href={`tel:${EMERGENCY_NUMBER}`}
                                className="btn danger"
                                onClick={handleConfirm}
                            >
                                <PhoneIcon size={15} />
                                <span>Call Now</span>
                            </a>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
