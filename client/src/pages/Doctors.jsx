import { useState, useEffect, useMemo } from 'react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import BookingModal from '../components/BookingModal';
import { Doctors } from '../services/api';
import { MapPinIcon, MailIcon, PhoneIcon, ClockIcon, AlertIcon, SearchIcon } from '../components/Icons';

const DEPARTMENTS = ['', 'Cardiology', 'Orthopedics', 'Dermatology', 'Neurology', 'Pediatrics', 'General Medicine', 'Gynecology', 'ENT'];

function getInitials(name = '') {
    return name
        .split(' ')
        .filter((w) => /^[A-Z]/.test(w))
        .slice(0, 2)
        .map((w) => w[0])
        .join('') || 'DR';
}

function getStatusClass(status = 'Available') {
    const normalized = status.toLowerCase();
    if (normalized === 'available') return 'available';
    if (normalized === 'on leave') return 'on-leave';
    return 'unavailable';
}

export default function DoctorsPage() {
    const [doctors, setDoctors] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [filters, setFilters] = useState({ specialty: '', location: '', name: '' });
    const [bookingDoctor, setBookingDoctor] = useState(null);

    useEffect(() => {
        setLoading(true);
        Doctors.getAll()
            .then((data) => {
                setDoctors(data.doctors || []);
            })
            .catch((err) => setError(err.message))
            .finally(() => setLoading(false));
    }, []);

    const filtered = useMemo(() => {
        let result = doctors;
        if (filters.specialty) result = result.filter((d) => d.specialty === filters.specialty);
        if (filters.location) {
            const loc = filters.location.toLowerCase();
            result = result.filter((d) => d.location?.toLowerCase().includes(loc));
        }
        if (filters.name) {
            const q = filters.name.toLowerCase();
            result = result.filter((d) => d.name?.toLowerCase().includes(q));
        }
        return result;
    }, [doctors, filters]);

    const handleSearch = (e) => {
        e.preventDefault();
    };

    const handleReset = () => {
        setFilters({ specialty: '', location: '', name: '' });
    };

    return (
        <>
            <Navbar />
            <main>
                <section className="container page-section">
                    <h1 className="section-title">Our Doctors</h1>

                    <form className="doctor-search" onSubmit={handleSearch}>
                        <div className="field">
                            <label htmlFor="dept">Department</label>
                            <select
                                id="dept"
                                value={filters.specialty}
                                onChange={(e) => setFilters((f) => ({ ...f, specialty: e.target.value }))}
                            >
                                {DEPARTMENTS.map((d) => (
                                    <option key={d} value={d}>{d || 'All Departments'}</option>
                                ))}
                            </select>
                        </div>
                        <div className="field">
                            <label htmlFor="location">Location</label>
                            <input
                                id="location"
                                type="text"
                                placeholder="e.g. Mumbai"
                                value={filters.location}
                                onChange={(e) => setFilters((f) => ({ ...f, location: e.target.value }))}
                            />
                        </div>
                        <div className="field">
                            <label htmlFor="doctor-name">Doctor Name</label>
                            <input
                                id="doctor-name"
                                type="text"
                                placeholder="Search by name"
                                value={filters.name}
                                onChange={(e) => setFilters((f) => ({ ...f, name: e.target.value }))}
                            />
                        </div>
                        <div className="actions">
                            <button className="btn primary" type="submit">
                                <SearchIcon size={16} />
                                <span>Search</span>
                            </button>
                            <button className="btn ghost" type="button" onClick={handleReset}>
                                Reset
                            </button>
                        </div>
                    </form>

                    {loading && (
                        <div className="state-panel">
                            <p>Loading doctors...</p>
                        </div>
                    )}

                    {!loading && error && (
                        <div className="state-panel state-panel--error">
                            <div className="state-panel-icon">
                                <AlertIcon size={22} />
                            </div>
                            <h3>Unable to load doctors</h3>
                            <p>{error}</p>
                        </div>
                    )}

                    {!loading && !error && (
                        filtered.length === 0 ? (
                            <div className="state-panel">
                                <h3>No doctors found</h3>
                                <p>Try adjusting or resetting your search filters.</p>
                            </div>
                        ) : (
                            <div className="doctors-grid">
                                {filtered.map((doc) => {
                                    const statusText = doc.availability_status || 'Available';
                                    const isAvailable = statusText === 'Available';
                                    return (
                                        <div
                                            key={doc._id || doc.id}
                                            className="card doc-card"
                                            data-dept={doc.specialty}
                                            data-location={doc.location}
                                        >
                                            <div className="doc-card-head">
                                                {doc.photo_url ? (
                                                    <img
                                                        src={doc.photo_url}
                                                        alt={doc.name}
                                                        className="avatar sm"
                                                    />
                                                ) : (
                                                    <div className="avatar sm">{getInitials(doc.name)}</div>
                                                )}
                                                <div className="doc-info">
                                                    <div className="name">{doc.name}</div>
                                                    <div className="meta">
                                                        {doc.specialty} {doc.designation ? `• ${doc.designation}` : ''}
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="doc-meta-list">
                                                {doc.location && (
                                                    <div className="doc-meta-row">
                                                        <MapPinIcon size={15} />
                                                        <span>{doc.location}</span>
                                                    </div>
                                                )}
                                                <div className="doc-meta-row">
                                                    <ClockIcon size={15} />
                                                    <span className={`status-badge ${getStatusClass(statusText)}`}>
                                                        {statusText}
                                                    </span>
                                                    {doc.availability && <span>({doc.availability})</span>}
                                                </div>
                                                {doc.email && (
                                                    <div className="doc-meta-row">
                                                        <MailIcon size={15} />
                                                        <span>{doc.email}</span>
                                                    </div>
                                                )}
                                                {doc.phone && (
                                                    <div className="doc-meta-row">
                                                        <PhoneIcon size={15} />
                                                        <span>{doc.phone}</span>
                                                    </div>
                                                )}
                                            </div>

                                            <button
                                                type="button"
                                                className="btn primary"
                                                onClick={() => setBookingDoctor(doc)}
                                                disabled={!isAvailable}
                                            >
                                                {isAvailable ? 'Book Appointment' : statusText}
                                            </button>
                                        </div>
                                    );
                                })}
                            </div>
                        )
                    )}
                </section>
            </main>

            <Footer />

            <BookingModal
                isOpen={!!bookingDoctor}
                preselectedDoctor={bookingDoctor}
                onClose={() => setBookingDoctor(null)}
            />
        </>
    );
}
