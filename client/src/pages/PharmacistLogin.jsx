import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { PharmacistAuth } from '../services/pharmacyApi';
import ThemeToggle from '../components/ThemeToggle';
import { useToast } from '../components/Toast';
import { ShieldIcon } from '../components/Icons';

export default function PharmacistLogin() {
    const navigate = useNavigate();
    const { showToast } = useToast();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            const res = await PharmacistAuth.login(email, password);
            localStorage.setItem('pharmacistToken', res.token);
            localStorage.setItem('pharmacistUser', JSON.stringify(res.pharmacist));
            showToast(`Welcome, ${res.pharmacist.name}`, 'success');
            navigate('/pharmacist');
        } catch (err) {
            showToast(err.message || 'Pharmacist login failed', 'error');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="login-page" style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem' }}>
            <div style={{ position: 'fixed', top: '1rem', right: '1rem' }}>
                <ThemeToggle />
            </div>
            <div className="pharmacy-card" style={{ maxWidth: '430px', width: '100%' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.5rem' }}>
                    <ShieldIcon size={22} />
                    <span className="hero-eyebrow" style={{ margin: 0 }}>Licensed Pharmacy Portal</span>
                </div>
                <h1 style={{ fontSize: '1.6rem', marginBottom: '0.35rem' }}>Pharmacist Sign In</h1>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '1.25rem' }}>
                    Authorized for registered pharmacists only. General admin accounts cannot approve prescription medicines.
                </p>

                <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '0.9rem' }}>
                    <div>
                        <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.3rem' }}>Pharmacist Email</label>
                        <input
                            type="email"
                            required
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="pharmacist@hospital.com"
                            style={{ width: '100%', padding: '0.65rem', borderRadius: '10px', border: '1px solid var(--border-subtle)', background: 'var(--glass-bg-nested)', color: 'var(--text-primary)' }}
                        />
                    </div>
                    <div>
                        <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.3rem' }}>Password</label>
                        <input
                            type="password"
                            required
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="••••••••"
                            style={{ width: '100%', padding: '0.65rem', borderRadius: '10px', border: '1px solid var(--border-subtle)', background: 'var(--glass-bg-nested)', color: 'var(--text-primary)' }}
                        />
                    </div>
                    <button type="submit" className="btn primary" disabled={loading}>
                        {loading ? 'Verifying Credentials...' : 'Sign In to Pharmacy Console'}
                    </button>
                </form>

                <div style={{ marginTop: '1.25rem', fontSize: '0.84rem', color: 'var(--text-secondary)', display: 'flex', justifyContent: 'space-between' }}>
                    <Link to="/login">Patient Login</Link>
                    <Link to="/admin-login">Admin Login</Link>
                </div>
            </div>
        </div>
    );
}

