import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';

export default function TermsConditions() {
    return (
        <>
            <Navbar />
            <main id="terms-page">
                <section className="page-hero">
                    <div className="container page-hero-inner">
                        <span className="page-badge">Legal Agreements</span>
                        <h1>Terms &amp; <span className="accent">Conditions</span></h1>
                        <p>
                            Please read these Terms &amp; Conditions carefully before using the Hospital Appointment Booking System.
                            By accessing or using our services, you agree to be bound by these terms.
                        </p>
                    </div>
                </section>

                <section className="legal-content container">
                    <div className="legal-grid">
                        <div className="legal-main card">
                            <div>
                                <p style={{ fontSize: '0.8rem', fontWeight: 600 }}>LAST UPDATED: MAY 30, 2026</p>
                                <p style={{ marginTop: '0.5rem' }}>
                                    Welcome to the Hospital Appointment Booking System. These terms and conditions govern your use of our
                                    online platform, including booking, cancelling, or managing medical appointments with our specialists.
                                </p>
                            </div>

                            <hr className="legal-divider" />

                            <div className="legal-section" id="acceptance">
                                <div className="section-title-wrap">
                                    <span className="section-num">1</span>
                                    <h2>Acceptance of Terms</h2>
                                </div>
                                <p>
                                    By registering an account, booking an appointment, or interacting with any feature of our website,
                                    you represent that you have read, understood, and agreed to be legally bound by these Terms &amp; Conditions
                                    and our Privacy Policy.
                                </p>
                            </div>

                            <div className="legal-section" id="responsibilities">
                                <div className="section-title-wrap">
                                    <span className="section-num">2</span>
                                    <h2>User Responsibilities &amp; Accounts</h2>
                                </div>
                                <p>
                                    To access appointment scheduling features, you are required to create a personalized patient account.
                                    As an account holder, you agree to:
                                </p>
                                <ul>
                                    <li>Provide complete, accurate, and up-to-date personal details, contact information, and medical histories.</li>
                                    <li>Maintain the absolute confidentiality of your account login credentials (email and password).</li>
                                    <li>Be entirely responsible for all activities and bookings occurring under your account.</li>
                                    <li>Promptly notify our administration of any suspicious or unauthorized access to your account.</li>
                                    <li>Treat all hospital staff, nurses, and medical professionals with respect, dignity, and courtesy.</li>
                                </ul>
                            </div>

                            <div className="legal-section" id="booking-rules">
                                <div className="section-title-wrap">
                                    <span className="section-num">3</span>
                                    <h2>Appointment Booking Rules</h2>
                                </div>
                                <ul>
                                    <li>Appointments are subject to real-time doctor availability and department scheduling constraints.</li>
                                    <li>Patients should select the medical department corresponding to their primary symptoms.</li>
                                    <li>Accounts are restricted from holding multiple active bookings with the same specialist at the same time.</li>
                                    <li>The hospital reserves the right to reschedule or reassign appointments due to unforeseen medical emergencies.</li>
                                </ul>
                            </div>

                            <div className="legal-section" id="cancellations">
                                <div className="section-title-wrap">
                                    <span className="section-num">4</span>
                                    <h2>Cancellation &amp; Rescheduling Policy</h2>
                                </div>
                                <ul>
                                    <li>If you need to cancel or reschedule your slot, please do so at least <strong>24 hours prior</strong> to the scheduled time.</li>
                                    <li>Cancellations and rescheduling can be performed through the "Appointments" panel in your dashboard.</li>
                                    <li>Repeated missed appointments without prior notice may result in temporary suspension of online booking privileges.</li>
                                </ul>
                            </div>

                            <div className="legal-section highlight-danger" id="emergency">
                                <div className="section-title-wrap">
                                    <span className="section-num">!</span>
                                    <h2>Emergency Medical Disclaimer</h2>
                                </div>
                                <p className="danger-text">
                                    <strong>THIS WEBSITE AND ONLINE BOOKING SYSTEM IS NOT TO BE USED FOR EMERGENCY MEDICAL CONDITIONS.</strong>
                                </p>
                                <ol>
                                    <li>Dial your local emergency medical services (e.g., 112, 108, or 911) immediately.</li>
                                    <li>Go directly to the nearest hospital Emergency Room (ER) or Casualty department.</li>
                                    <li>Use the website's <strong>Emergency Call</strong> button to directly contact our trauma desk.</li>
                                </ol>
                            </div>
                        </div>

                        <div className="legal-sidebar">
                            <div className="card sticky-sidebar">
                                <h3>Quick Navigation</h3>
                                <ul className="sidebar-links">
                                    <li><a href="#acceptance">1. Acceptance of Terms</a></li>
                                    <li><a href="#responsibilities">2. User Responsibilities</a></li>
                                    <li><a href="#booking-rules">3. Appointment Rules</a></li>
                                    <li><a href="#cancellations">4. Cancellation Policy</a></li>
                                    <li><a href="#emergency" className="text-danger">Emergency Disclaimer</a></li>
                                </ul>
                                <div className="sidebar-cta">
                                    <h4>Need Clarification?</h4>
                                    <p>Our administration desk is here to assist you with any legal or platform questions.</p>
                                    <Link to="/contact" className="btn primary btn-sm" style={{ width: '100%' }}>
                                        Contact Helpdesk
                                    </Link>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>
            </main>
            <Footer />
        </>
    );
}
