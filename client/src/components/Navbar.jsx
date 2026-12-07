import { useState, useEffect, useRef } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { signOut } from 'firebase/auth';
import { auth } from '../services/firebase';
import { useAuth } from '../context/AuthContext';
import ThemeToggle from './ThemeToggle';
import ConfirmDialog from './ConfirmDialog';
import {
    BuildingIcon,
    MenuIcon,
    XIcon,
    AlertIcon,
    ShieldIcon,
    LogOutIcon,
    ActivityIcon,
} from './Icons';

export default function Navbar() {
    const { user } = useAuth();
    const navigate = useNavigate();
    const [menuOpen, setMenuOpen] = useState(false);
    const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
    const dropdownRef = useRef(null);

    useEffect(() => {
        function handleClickOutside(event) {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setMenuOpen(false);
            }
        }
        function handleEscape(event) {
            if (event.key === 'Escape') setMenuOpen(false);
        }
        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('keydown', handleEscape);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', handleEscape);
        };
    }, []);

    const handleConfirmLogout = async () => {
        setShowLogoutConfirm(false);
        await signOut(auth);
        navigate('/login');
    };

    return (
        <>
            <header className="site-header">
                <div className="container nav">
                    <Link to={user ? '/' : '/login'} className="brand">
                        <span className="brand-mark">
                            <BuildingIcon size={18} />
                        </span>
                        <span>Hospital Management</span>
                    </Link>

                    {user && (
                        <nav className="nav-menu" aria-label="Main navigation">
                            <div className="nav-links">
                                <NavLink to="/" end>Home</NavLink>
                                <NavLink to="/doctors">Doctors</NavLink>
                                <NavLink to="/appointments">Appointments</NavLink>
                                <NavLink to="/pharmacy">Pharmacy</NavLink>
                                {user?.role === 'admin' && (
                                    <NavLink to="/admin">Admin Panel</NavLink>
                                )}
                            </div>
                        </nav>
                    )}

                    <div className="nav-actions">
                        <ThemeToggle />

                        {user ? (
                            <button
                                type="button"
                                className="btn-logout-nav"
                                onClick={() => setShowLogoutConfirm(true)}
                            >
                                <LogOutIcon size={15} />
                                <span>Logout</span>
                            </button>
                        ) : (
                            <button
                                type="button"
                                className="btn-login-nav"
                                onClick={() => navigate('/login')}
                            >
                                Login
                            </button>
                        )}

                        <div className="hamburger-container" ref={dropdownRef}>
                            <button
                                type="button"
                                className={`hamburger-toggle${menuOpen ? ' active' : ''}`}
                                onClick={() => setMenuOpen((o) => !o)}
                                aria-label="Toggle Navigation Menu"
                                aria-expanded={menuOpen}
                            >
                                {menuOpen ? <XIcon size={18} /> : <MenuIcon size={18} />}
                            </button>

                            {menuOpen && (
                                <>
                                    <div className="hamburger-overlay" onClick={() => setMenuOpen(false)} />
                                    <div className="hamburger-dropdown" role="menu">
                                        {user && (
                                            <div className="dropdown-mobile-nav">
                                                <div className="dropdown-header">Navigation</div>
                                                <NavLink to="/" end className="dropdown-item" onClick={() => setMenuOpen(false)}>Home</NavLink>
                                                <NavLink to="/doctors" className="dropdown-item" onClick={() => setMenuOpen(false)}>Doctors</NavLink>
                                                <NavLink to="/appointments" className="dropdown-item" onClick={() => setMenuOpen(false)}>Appointments</NavLink>
                                                <NavLink to="/pharmacy" className="dropdown-item" onClick={() => setMenuOpen(false)}>Pharmacy</NavLink>
                                                {user?.role === 'admin' && (
                                                    <NavLink to="/admin" className="dropdown-item" onClick={() => setMenuOpen(false)}>Admin Panel</NavLink>
                                                )}
                                            </div>
                                        )}

                                        <div className="dropdown-header">Hospital &amp; Support</div>

                                        {user && (
                                            <>
                                                <NavLink
                                                    to="/about"
                                                    className="dropdown-item"
                                                    onClick={() => setMenuOpen(false)}
                                                >
                                                    <span className="dropdown-icon">
                                                        <BuildingIcon size={16} />
                                                    </span>
                                                    <div className="dropdown-desc-wrap">
                                                        <span className="dropdown-item-title">About Us</span>
                                                        <span className="dropdown-item-subtitle">Our Hospital &amp; Team</span>
                                                    </div>
                                                </NavLink>

                                                <NavLink
                                                    to="/contact"
                                                    className="dropdown-item"
                                                    onClick={() => setMenuOpen(false)}
                                                >
                                                    <span className="dropdown-icon">
                                                        <ActivityIcon size={16} />
                                                    </span>
                                                    <div className="dropdown-desc-wrap">
                                                        <span className="dropdown-item-title">Contact Us</span>
                                                        <span className="dropdown-item-subtitle">Get in Touch &amp; Locations</span>
                                                    </div>
                                                </NavLink>
                                            </>
                                        )}

                                        {user && (
                                            <NavLink
                                                to="/faq"
                                                className="dropdown-item"
                                                onClick={() => setMenuOpen(false)}
                                            >
                                                <span className="dropdown-icon">
                                                    <AlertIcon size={16} />
                                                </span>
                                                <div className="dropdown-desc-wrap">
                                                    <span className="dropdown-item-title">FAQ</span>
                                                    <span className="dropdown-item-subtitle">Frequently Asked Questions</span>
                                                </div>
                                            </NavLink>
                                        )}

                                        <NavLink
                                            to="/terms"
                                            className="dropdown-item"
                                            onClick={() => setMenuOpen(false)}
                                        >
                                            <span className="dropdown-icon">
                                                <ActivityIcon size={16} />
                                            </span>
                                            <div className="dropdown-desc-wrap">
                                                <span className="dropdown-item-title">Terms &amp; Conditions</span>
                                                <span className="dropdown-item-subtitle">Rules &amp; Agreement</span>
                                            </div>
                                        </NavLink>

                                        <NavLink
                                            to="/privacy"
                                            className="dropdown-item"
                                            onClick={() => setMenuOpen(false)}
                                        >
                                            <span className="dropdown-icon">
                                                <ShieldIcon size={16} />
                                            </span>
                                            <div className="dropdown-desc-wrap">
                                                <span className="dropdown-item-title">Privacy Policy</span>
                                                <span className="dropdown-item-subtitle">Security &amp; Data Usage</span>
                                            </div>
                                        </NavLink>

                                        <NavLink
                                            to="/pharmacist-login"
                                            className="dropdown-item"
                                            onClick={() => setMenuOpen(false)}
                                        >
                                            <span className="dropdown-icon">
                                                <ShieldIcon size={16} />
                                            </span>
                                            <div className="dropdown-desc-wrap">
                                                <span className="dropdown-item-title">Pharmacist Portal</span>
                                                <span className="dropdown-item-subtitle">Licensed Rx Verification</span>
                                            </div>
                                        </NavLink>
                                    </div>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            </header>

            <ConfirmDialog
                isOpen={showLogoutConfirm}
                title="Sign Out"
                message="Are you sure you want to logout from your account?"
                confirmLabel="Logout"
                variant="danger"
                onConfirm={handleConfirmLogout}
                onCancel={() => setShowLogoutConfirm(false)}
            />
        </>
    );
}
