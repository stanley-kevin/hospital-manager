import { useState, useEffect } from 'react';
import { Doctors, Appointments } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { CheckIcon, AlertIcon, XIcon } from './Icons';

const TIME_SLOTS = [
    { value: '09:00', label: '9:00 AM' },
    { value: '10:00', label: '10:00 AM' },
    { value: '11:00', label: '11:00 AM' },
    { value: '14:00', label: '2:00 PM' },
    { value: '15:00', label: '3:00 PM' },
    { value: '16:00', label: '4:00 PM' },
];

export default function BookingModal({ isOpen, onClose, preselectedDoctor = null }) {
    const { user } = useAuth();
    const [doctors, setDoctors] = useState([]);
    const [loadingDoctors, setLoadingDoctors] = useState(false);
    const [loadError, setLoadError] = useState('');
    const [form, setForm] = useState({
        doctorId: '',
        date: '',
        time: '',
        patientName: '',
        patientPhone: '',
        reason: '',
    });
    const [success, setSuccess] = useState(false);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (!isOpen) return;

        const onKeyDown = (e) => {
            if (e.key === 'Escape' && !loading) onClose();
        };
        document.addEventListener('keydown', onKeyDown);

        setLoadingDoctors(true);
        setLoadError('');
        Doctors.getAll()
            .then((data) => {
                const list = data.doctors || [];
                setDoctors(list);
                if (list.length === 0) {
                    setLoadError('No doctors available at the moment.');
                }
            })
            .catch((err) => {
                setDoctors([]);
                setLoadError(err.message || 'Failed to load doctors. Please try again.');
            })
            .finally(() => setLoadingDoctors(false));

        setSuccess(false);
        setError('');

        setForm({
            doctorId: preselectedDoctor ? (preselectedDoctor.id || preselectedDoctor._id || '') : '',
            date: '',
            time: '',
            patientName: user?.name || '',
            patientPhone: user?.phone || '',
            reason: '',
        });

        return () => document.removeEventListener('keydown', onKeyDown);
    }, [isOpen, preselectedDoctor, user, onClose, loading]);

    const handleChange = (e) => {
        setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        try {
            const doctor = doctors.find((d) => String(d.id || d._id) === String(form.doctorId));
            await Appointments.book({
                doctorId: form.doctorId,
                doctorName: doctor?.name || '',
                specialty: doctor?.specialty || '',
                date: form.date,
                time: form.time,
                patientName: form.patientName,
                patientPhone: form.patientPhone,
                reason: form.reason,
            });
            setSuccess(true);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    if (!isOpen) return null;

    const selectedDoc = doctors.find((d) => String(d.id || d._id) === String(form.doctorId));

    return (
        <div className="modal" role="dialog" aria-modal="true" aria-labelledby="booking-modal-title">
            <div className="modal-overlay" onClick={!loading ? onClose : undefined} />
            <div className="modal-content">
                {success ? (
                    <div className="success-content">
                        <div className="success-icon">
                            <CheckIcon size={24} />
                        </div>
                        <h3 id="booking-modal-title">Appointment Booked Successfully</h3>
                        <p>Your appointment has been scheduled and is awaiting confirmation.</p>
                        <button type="button" className="btn primary" onClick={onClose}>
                            Done
                        </button>
                    </div>
                ) : (
                    <>
                        <div className="modal-header">
                            <h3 id="booking-modal-title">Book Appointment</h3>
                            <button
                                type="button"
                                className="modal-close"
                                onClick={onClose}
                                aria-label="Close booking modal"
                            >
                                <XIcon size={18} />
                            </button>
                        </div>
                        <form className="booking-form" onSubmit={handleSubmit}>
                            <div className="form-group">
                                <label htmlFor="booking-doctor">Doctor</label>
                                {loadError && (
                                    <div className="error-message">
                                        <AlertIcon size={16} />
                                        <span>{loadError}</span>
                                    </div>
                                )}
                                <select
                                    id="booking-doctor"
                                    name="doctorId"
                                    required
                                    value={form.doctorId}
                                    onChange={handleChange}
                                    disabled={loadingDoctors}
                                >
                                    <option value="">{loadingDoctors ? 'Loading doctors...' : 'Select a doctor'}</option>
                                    {doctors.map((d) => (
                                        <option key={d.id || d._id} value={d.id || d._id}>
                                            {d.name} — {d.specialty}
                                        </option>
                                    ))}
                                </select>
                                {selectedDoc && (
                                    <div className="doctor-meta-hint">
                                        Department: <strong>{selectedDoc.specialty}</strong>
                                        {selectedDoc.designation ? ` | Specialization: ${selectedDoc.designation}` : ''}
                                    </div>
                                )}
                            </div>

                            <div className="form-row">
                                <div className="form-group">
                                    <label htmlFor="booking-date">Date</label>
                                    <input
                                        id="booking-date"
                                        type="date"
                                        name="date"
                                        required
                                        value={form.date}
                                        onChange={handleChange}
                                        min={new Date().toISOString().split('T')[0]}
                                    />
                                </div>
                                <div className="form-group">
                                    <label htmlFor="booking-time">Time</label>
                                    <select
                                        id="booking-time"
                                        name="time"
                                        required
                                        value={form.time}
                                        onChange={handleChange}
                                    >
                                        <option value="">Select time</option>
                                        {TIME_SLOTS.map((s) => (
                                            <option key={s.value} value={s.value}>
                                                {s.label}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <div className="form-group">
                                <label htmlFor="booking-patient-name">Patient Name</label>
                                <input
                                    id="booking-patient-name"
                                    type="text"
                                    name="patientName"
                                    required
                                    placeholder="Enter patient name"
                                    value={form.patientName}
                                    onChange={handleChange}
                                />
                            </div>

                            <div className="form-group">
                                <label htmlFor="booking-patient-phone">Phone Number</label>
                                <input
                                    id="booking-patient-phone"
                                    type="tel"
                                    name="patientPhone"
                                    required
                                    placeholder="Enter phone number"
                                    value={form.patientPhone}
                                    onChange={handleChange}
                                />
                            </div>

                            <div className="form-group">
                                <label htmlFor="booking-reason">Reason for Visit</label>
                                <textarea
                                    id="booking-reason"
                                    name="reason"
                                    rows={3}
                                    placeholder="Describe your symptoms"
                                    value={form.reason}
                                    onChange={handleChange}
                                />
                            </div>

                            {error && (
                                <div className="error-message">
                                    <AlertIcon size={16} />
                                    <span>{error}</span>
                                </div>
                            )}

                            <div className="form-actions">
                                <button type="button" className="btn ghost" onClick={onClose}>
                                    Cancel
                                </button>
                                <button type="submit" className="btn primary" disabled={loading}>
                                    {loading ? 'Booking...' : 'Book Appointment'}
                                </button>
                            </div>
                        </form>
                    </>
                )}
            </div>
        </div>
    );
}
