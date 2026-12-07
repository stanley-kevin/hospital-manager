import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';

export default function PrivacyPolicy() {
    return (
        <>
            <Navbar />
            <main id="privacy-page">
                <section className="page-hero">
                    <div className="container page-hero-inner">
                        <span className="page-badge">Privacy &amp; Security</span>
                        <h1>Privacy <span className="accent">Policy</span></h1>
                        <p>
                            Your health information privacy is our highest priority. Learn how we securely collect, use,
                            and protect your personal and medical data.
                        </p>
                    </div>
                </section>

                <section className="legal-content container">
                    <div className="legal-grid">
                        <div className="legal-main card">
                            <div>
                                <p style={{ fontSize: '0.8rem', fontWeight: 600 }}>LAST UPDATED: MAY 30, 2026</p>
                                <p style={{ marginTop: '0.5rem' }}>
                                    At the Hospital Appointment Booking System, we are dedicated to maintaining the confidentiality
                                    and integrity of our patients' personal and medical data.
                                </p>
                            </div>

                            <hr className="legal-divider" />

                            <div className="legal-section" id="collected">
                                <div className="section-title-wrap">
                                    <span className="section-num">1</span>
                                    <h2>Information We Collect</h2>
                                </div>
                                <ul>
                                    <li><strong>Personal Identification Details:</strong> Full name and account identifiers.</li>
                                    <li><strong>Contact Data:</strong> Email address and phone numbers for appointment confirmations.</li>
                                    <li><strong>Clinical Booking Records:</strong> Appointed department, reason for visit, date/time logs, and assigned physician.</li>
                                    <li><strong>Technical System Info:</strong> Browser session tokens required to maintain secure login states.</li>
                                </ul>
                            </div>

                            <div className="legal-section" id="data-usage">
                                <div className="section-title-wrap">
                                    <span className="section-num">2</span>
                                    <h2>How We Use Your Data</h2>
                                </div>
                                <ul>
                                    <li>Create, authorize, and securely manage your patient dashboard and booking history.</li>
                                    <li>Facilitate real-time appointment matching, confirmations, and scheduling updates.</li>
                                    <li>Maintain system security and audit administrative role actions.</li>
                                    <li>Comply with healthcare guidelines and regulatory frameworks.</li>
                                </ul>
                            </div>

                            <div className="legal-section" id="security">
                                <div className="section-title-wrap">
                                    <span className="section-num">3</span>
                                    <h2>Data Security &amp; Encryption</h2>
                                </div>
                                <ul>
                                    <li><strong>Secure Transmission (SSL/TLS):</strong> Data sent between your browser and our servers is encrypted.</li>
                                    <li><strong>Strict Access Control:</strong> Access to patient data is restricted to authorized administrators and staff.</li>
                                </ul>
                            </div>

                            <div className="legal-section" id="user-rights">
                                <div className="section-title-wrap">
                                    <span className="section-num">4</span>
                                    <h2>Your Rights &amp; Choices</h2>
                                </div>
                                <ul>
                                    <li><strong>Access:</strong> Review the personal and booking records associated with your account.</li>
                                    <li><strong>Rectification:</strong> Request corrections to inaccurate contact details or profiles.</li>
                                    <li><strong>Data Erasure:</strong> Request deletion of your account and personal history, subject to statutory retention laws.</li>
                                </ul>
                            </div>

                            <div className="legal-section" id="cookies">
                                <div className="section-title-wrap">
                                    <span className="section-num">5</span>
                                    <h2>Cookies &amp; Local Storage</h2>
                                </div>
                                <p>
                                    We use browser storage strictly for functional purposes such as keeping you signed in and
                                    remembering your Dark/Light theme preference.
                                </p>
                            </div>

                            <div className="legal-section" id="contact">
                                <div className="section-title-wrap">
                                    <span className="section-num">6</span>
                                    <h2>Privacy Contact &amp; Support</h2>
                                </div>
                                <p>
                                    For any questions regarding this Privacy Policy or your patient rights, please contact our Data Protection Officer:
                                </p>
                                <p style={{ marginTop: '0.5rem' }}>
                                    Email: <a href="mailto:astanleykevin@gmail.com">astanleykevin@gmail.com</a><br />
                                    Phone: +91 99944 04779 (Ext. 400)<br />
                                    Location: Ground Floor, Block A, Main Campus Office
                                </p>
                            </div>
                        </div>

                        <div className="legal-sidebar">
                            <div className="card sticky-sidebar">
                                <h3>Quick Navigation</h3>
                                <ul className="sidebar-links">
                                    <li><a href="#collected">1. Data We Collect</a></li>
                                    <li><a href="#data-usage">2. How We Use Data</a></li>
                                    <li><a href="#security">3. Data Security</a></li>
                                    <li><a href="#user-rights">4. Your Rights</a></li>
                                    <li><a href="#cookies">5. Cookies Policy</a></li>
                                    <li><a href="#contact">6. Contact Support</a></li>
                                </ul>
                                <div className="sidebar-cta">
                                    <h4>Your Data is Safe</h4>
                                    <p>Our platform protects all client interactions with encrypted connections.</p>
                                    <Link to="/login" className="btn secondary btn-sm" style={{ width: '100%' }}>
                                        Access Account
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
