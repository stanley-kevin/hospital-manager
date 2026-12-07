import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import BookingModal from '../components/BookingModal';
import {
    SearchIcon,
    CalendarIcon,
    StethoscopeIcon,
    ShieldIcon,
    PhoneIcon,
    ActivityIcon,
    UsersIcon,
    BuildingIcon,
    ClockIcon,
} from '../components/Icons';

function Counter({ end, duration = 1200, suffix = '' }) {
    const [count, setCount] = useState(0);

    useEffect(() => {
        let start = 0;
        const increment = end / (duration / 16);
        const timer = setInterval(() => {
            start += increment;
            if (start >= end) {
                setCount(end);
                clearInterval(timer);
            } else {
                setCount(Math.floor(start));
            }
        }, 16);
        return () => clearInterval(timer);
    }, [end, duration]);

    return <span>{count}{suffix}</span>;
}

export default function Home() {
    const navigate = useNavigate();
    const [bookingOpen, setBookingOpen] = useState(false);

    return (
        <>
            <Navbar />
            <main id="home">
                <section className="hero">
                    <div className="container hero-grid">
                        <div className="hero-copy">
                            <span className="hero-eyebrow">Patient Care Portal</span>
                            <h1>
                                Book Your <span className="accent">Doctor</span> Appointment{' '}
                                <span className="champagne-accent">Online</span>
                            </h1>
                            <p>
                                Easily schedule your visit with experienced specialists, manage upcoming consultations, and stay connected with our clinical team.
                            </p>
                            <div className="hero-cta">
                                <button type="button" className="btn primary" onClick={() => setBookingOpen(true)}>
                                    Book Appointment
                                </button>
                                <button type="button" className="btn ghost" onClick={() => navigate('/appointments')}>
                                    View My Appointments
                                </button>
                            </div>
                        </div>

                        <div className="hero-panel" aria-label="Care summary">
                            <div className="hero-panel-header">
                                <span className="hero-panel-title">Clinical Scheduling</span>
                                <span className="hero-panel-badge">24/7 Support</span>
                            </div>
                            <div className="hero-panel-list">
                                <div className="hero-panel-row">
                                    <div className="hero-panel-row-left">
                                        <span className="hero-panel-icon"><StethoscopeIcon size={18} /></span>
                                        <div>
                                            <div className="hero-panel-label">Multi-Specialty Roster</div>
                                            <div className="hero-panel-sub">Cardiology, Neurology, Pediatrics &amp; more</div>
                                        </div>
                                    </div>
                                </div>
                                <div className="hero-panel-row">
                                    <div className="hero-panel-row-left">
                                        <span className="hero-panel-icon"><ClockIcon size={18} /></span>
                                        <div>
                                            <div className="hero-panel-label">Real-Time Slot Availability</div>
                                            <div className="hero-panel-sub">Instant confirmation &amp; conflict checks</div>
                                        </div>
                                    </div>
                                </div>
                                <div className="hero-panel-row">
                                    <div className="hero-panel-row-left">
                                        <span className="hero-panel-icon"><ShieldIcon size={18} /></span>
                                        <div>
                                            <div className="hero-panel-label">Protected Patient Records</div>
                                            <div className="hero-panel-sub">Encrypted session &amp; booking history</div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                <section className="features container">
                    <button
                        type="button"
                        className="card interactive-card"
                        onClick={() => navigate('/doctors')}
                    >
                        <div className="card-icon">
                            <SearchIcon size={22} />
                        </div>
                        <h3>Search Doctors</h3>
                        <p>Find specialists by department &amp; location.</p>
                    </button>

                    <button
                        type="button"
                        className="card interactive-card"
                        onClick={() => navigate('/appointments')}
                    >
                        <div className="card-icon">
                            <CalendarIcon size={22} />
                        </div>
                        <h3>Manage Appointments</h3>
                        <p>View, reschedule, or cancel your bookings.</p>
                    </button>
                </section>

                <section className="section-block section-block--surface">
                    <div className="container">
                        <div className="section-header">
                            <h2>Why Choose Us</h2>
                            <p>
                                We provide outstanding healthcare services with qualified staff, state-of-the-art facilities, and 24/7 dedicated support.
                            </p>
                        </div>

                        <div className="why-grid">
                            {[
                                { icon: <StethoscopeIcon size={20} />, title: 'Experienced Doctors', desc: 'Our clinic hosts highly qualified specialists across multiple healthcare departments.' },
                                { icon: <CalendarIcon size={20} />, title: 'Easy Online Booking', desc: 'Book, reschedule, or cancel your doctor visits from the comfort of your home.' },
                                { icon: <ShieldIcon size={20} />, title: 'Secure Patient Data', desc: 'Your personal records and medical histories are protected with strict access controls.' },
                                { icon: <PhoneIcon size={20} />, title: '24/7 Emergency Support', desc: 'Immediate medical assistance and helpline always active for any healthcare emergency.' },
                                { icon: <ActivityIcon size={20} />, title: 'Fast Appointment Management', desc: 'Instant confirmation and synchronization between patient and doctor schedules.' },
                                { icon: <UsersIcon size={20} />, title: 'Trusted Healthcare Services', desc: 'Dedicated to providing top-quality clinical care and ensuring maximum patient safety.' },
                            ].map((item) => (
                                <div key={item.title} className="why-card">
                                    <span className="why-card-icon">{item.icon}</span>
                                    <div>
                                        <h3>{item.title}</h3>
                                        <p>{item.desc}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>

                <section className="section-block">
                    <div className="container">
                        <div className="section-header">
                            <h2>Hospital Statistics</h2>
                            <p>Our continuous dedication to clinical excellence and patient care in numbers.</p>
                        </div>

                        <div className="stats-grid">
                            {[
                                { icon: <StethoscopeIcon size={22} />, label: 'Doctors', count: 50 },
                                { icon: <UsersIcon size={22} />, label: 'Patients', count: 500 },
                                { icon: <CalendarIcon size={22} />, label: 'Appointments', count: 1000 },
                                { icon: <BuildingIcon size={22} />, label: 'Departments', count: 10 },
                            ].map((stat) => (
                                <div key={stat.label} className="card home-stat-card">
                                    <div className="home-stat-icon">{stat.icon}</div>
                                    <span className="home-stat-value">
                                        <Counter end={stat.count} suffix="+" />
                                    </span>
                                    <span className="home-stat-label">{stat.label}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>
            </main>

            <Footer />
            <BookingModal isOpen={bookingOpen} onClose={() => setBookingOpen(false)} />
        </>
    );
}
