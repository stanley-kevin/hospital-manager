import { useState, useEffect, useCallback } from 'react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import ConfirmDialog from '../components/ConfirmDialog';
import { useToast } from '../components/Toast';
import { Appointments } from '../services/api';
import { CalendarIcon, ClockIcon, AlertIcon, XIcon } from '../components/Icons';

const TIME_SLOTS = [
    { value: '09:00', label: '9:00 AM' },
    { value: '10:00', label: '10:00 AM' },
    { value: '11:00', label: '11:00 AM' },
    { value: '14:00', label: '2:00 PM' },
    { value: '15:00', label: '3:00 PM' },
    { value: '16:00', label: '4:00 PM' },
];

function timeTo12hr(t) {
    if (!t) return t;
    const [h, m] = t.split(':').map(Number);
    const ampm = h >= 12 ? 'PM' : 'AM';
    return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${ampm}`;
}

function statusClass(status) {
    return {
        confirmed: 'confirmed',
        completed: 'completed',
        pending: 'pending',
        cancelled: 'cancelled',
    }[status] || 'pending';
}

function getInitials(name = '') {
    return name
        .split(' ')
        .filter((w) => /^[A-Z]/.test(w))
        .slice(0, 2)
        .map((w) => w[0])
        .join('') || 'DR';
}

export default function AppointmentsPage() {
    const { showToast } = useToast();
    const [appointments, setAppointments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [cancelTarget, setCancelTarget] = useState(null);
    const [cancelling, setCancelling] = useState(false);

    const [rescheduleTarget, setRescheduleTarget] = useState(null);
    const [rescheduleForm, setRescheduleForm] = useState({ date: '', time: '' });
    const [rescheduling, setRescheduling] = useState(false);

    const loadAppointments = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const data = await Appointments.getMine();
            setAppointments(data.appointments || []);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadAppointments();
    }, [loadAppointments]);

    const handleConfirmCancel = async () => {
        if (!cancelTarget) return;
        setCancelling(true);
        try {
            await Appointments.cancel(cancelTarget);
            showToast('Appointment cancelled successfully.', 'success');
            setCancelTarget(null);
            loadAppointments();
        } catch (err) {
            showToast('Failed to cancel: ' + err.message, 'error');
        } finally {
            setCancelling(false);
        }
    };

    const openReschedule = (appt) => {
        setRescheduleTarget(appt);
        setRescheduleForm({
            date: appt.date || '',
            time: appt.time ? appt.time.substring(0, 5) : '',
        });
    };

    const handleRescheduleSubmit = async (e) => {
        e.preventDefault();
        if (!rescheduleTarget) return;
        setRescheduling(true);
        try {
            await Appointments.update(rescheduleTarget.id || rescheduleTarget._id, rescheduleForm);
            showToast('Appointment rescheduled successfully.', 'success');
            setRescheduleTarget(null);
            loadAppointments();
        } catch (err) {
            showToast('Failed to reschedule: ' + err.message, 'error');
        } finally {
            setRescheduling(false);
        }
    };

    return (
        <>
            <Navbar />
            <main>
                <section className="container page-section">
                    <h1 className="section-title">My Appointments</h1>

                    {loading && (
                        <div className="state-panel">
                            <p>Loading your appointments...</p>
                        </div>
                    )}

                    {!loading && error && (
                        <div className="state-panel state-panel--error">
                            <div className="state-panel-icon">
                                <AlertIcon size={22} />
                            </div>
                            <h3>Unable to load appointments</h3>
                            <p>{error}</p>
                        </div>
                    )}

                    {!loading && !error && appointments.length === 0 && (
                        <div className="state-panel">
                            <div className="state-panel-icon">
                                <CalendarIcon size={22} />
                            </div>
                            <h3>No appointments yet</h3>
                            <p>Book your first appointment from the home or doctors page.</p>
                        </div>
                    )}

                    {!loading && !error && appointments.length > 0 && (
                        <div className="appointments-grid">
                            {appointments.map((a) => {
                                const apptId = a.id || a._id;
                                return (
                                    <div key={apptId} className="card appointment-card">
                                        <div className="appointment-header">
                                            <div className="avatar sm">{getInitials(a.doctorName)}</div>
                                            <div className="appointment-info">
                                                <div className="doctor">{a.doctorName}</div>
                                                <div className="meta">{a.specialty || 'Consultation'}</div>
                                            </div>
                                            <span className={`status-badge ${statusClass(a.status)}`}>
                                                {a.status.charAt(0).toUpperCase() + a.status.slice(1)}
                                            </span>
                                        </div>

                                        <div className="appointment-details">
                                            <div className="detail-item">
                                                <CalendarIcon size={15} />
                                                <span>{a.date}</span>
                                            </div>
                                            <div className="detail-item">
                                                <ClockIcon size={15} />
                                                <span>{timeTo12hr(a.time)}</span>
                                            </div>
                                            {a.reason && (
                                                <div className="detail-item detail-item--full">
                                                    <span>Reason: {a.reason}</span>
                                                </div>
                                            )}
                                        </div>

                                        {a.status !== 'cancelled' && a.status !== 'completed' && (
                                            <div className="appointment-actions">
                                                <button
                                                    type="button"
                                                    className="btn ghost btn-sm"
                                                    onClick={() => openReschedule(a)}
                                                >
                                                    Reschedule
                                                </button>
                                                <button
                                                    type="button"
                                                    className="btn tertiary btn-sm"
                                                    onClick={() => setCancelTarget(apptId)}
                                                >
                                                    Cancel
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </section>
            </main>

            <Footer />

            <ConfirmDialog
                isOpen={!!cancelTarget}
                title="Cancel Appointment"
                message="Are you sure you want to cancel this appointment?"
                confirmLabel="Cancel Appointment"
                cancelLabel="Keep"
                variant="danger"
                loading={cancelling}
                onConfirm={handleConfirmCancel}
                onCancel={() => setCancelTarget(null)}
            />

            {rescheduleTarget && (
                <div className="modal" role="dialog" aria-modal="true" aria-labelledby="reschedule-title">
                    <div className="modal-overlay" onClick={!rescheduling ? () => setRescheduleTarget(null) : undefined} />
                    <div className="modal-content">
                        <div className="modal-header">
                            <h3 id="reschedule-title">Reschedule Appointment</h3>
                            <button
                                type="button"
                                className="modal-close"
                                onClick={() => setRescheduleTarget(null)}
                                aria-label="Close modal"
                            >
                                <XIcon size={18} />
                            </button>
                        </div>
                        <form className="booking-form" onSubmit={handleRescheduleSubmit}>
                            <div className="form-row">
                                <div className="form-group">
                                    <label htmlFor="reschedule-date">New Date</label>
                                    <input
                                        id="reschedule-date"
                                        type="date"
                                        required
                                        value={rescheduleForm.date}
                                        min={new Date().toISOString().split('T')[0]}
                                        onChange={(e) => setRescheduleForm((f) => ({ ...f, date: e.target.value }))}
                                    />
                                </div>
                                <div className="form-group">
                                    <label htmlFor="reschedule-time">New Time</label>
                                    <select
                                        id="reschedule-time"
                                        required
                                        value={rescheduleForm.time}
                                        onChange={(e) => setRescheduleForm((f) => ({ ...f, time: e.target.value }))}
                                    >
                                        <option value="">Select time</option>
                                        {TIME_SLOTS.map((s) => (
                                            <option key={s.value} value={s.value}>{s.label}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                            <div className="form-actions">
                                <button type="button" className="btn ghost" onClick={() => setRescheduleTarget(null)}>
                                    Cancel
                                </button>
                                <button type="submit" className="btn primary" disabled={rescheduling}>
                                    {rescheduling ? 'Saving...' : 'Save Changes'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </>
    );
}
