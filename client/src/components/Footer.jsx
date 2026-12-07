import { Link } from 'react-router-dom';

export default function Footer() {
    return (
        <footer className="site-footer">
            <div className="container footer-inner">
                <span className="footer-copy">
                    &copy; {new Date().getFullYear()} Hospital Management System
                </span>
                <nav className="footer-links" aria-label="Footer navigation">
                    <Link to="/about">About</Link>
                    <Link to="/faq">FAQ</Link>
                    <Link to="/contact">Contact</Link>
                    <Link to="/terms">Terms</Link>
                    <Link to="/privacy">Privacy</Link>
                </nav>
            </div>
        </footer>
    );
}
