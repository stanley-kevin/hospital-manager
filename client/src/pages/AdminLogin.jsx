import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AdminAuth } from '../services/adminApi';
import ThemeToggle from '../components/ThemeToggle';
import { ShieldIcon, AlertIcon } from '../components/Icons';

export default function AdminLogin() {
    const navigate = useNavigate();
    const [form, setForm] = useState({ email: '', password: '' });
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleChange = (e) =>
        setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        try {
            const data = await AdminAuth.login(form.email, form.password);
            localStorage.setItem('adminToken', data.token);
            localStorage.setItem('adminUser', JSON.stringify(data.admin));
            navigate('/admin', { replace: true });
        } catch (err) {
            setError(err.message || 'Invalid credentials');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="auth-page">
            <div className="auth-theme-bar">
                <ThemeToggle />
            </div>

            <div className="auth-card">
                <div className="auth-header">
                    <div className="auth-logo auth-logo--admin">
                        <ShieldIcon size={24} />
                    </div>
                    <h1>Admin Portal</h1>
                    <p>Hospital Management System</p>
                </div>

                <form className="auth-form" onSubmit={handleSubmit}>
                    <div className="form-group">
                        <label htmlFor="al-email">Admin Email</label>
                        <input
                            id="al-email"
                            type="email"
                            name="email"
                            required
                            placeholder="admin@hospital.com"
                            value={form.email}
                            onChange={handleChange}
                            autoComplete="off"
                        />
                    </div>

                    <div className="form-group">
                        <label htmlFor="al-password">Password</label>
                        <input
                            id="al-password"
                            type="password"
                            name="password"
                            required
                            placeholder="Enter admin password"
                            value={form.password}
                            onChange={handleChange}
                            autoComplete="off"
                        />
                    </div>

                    {error && (
                        <div className="error-message" role="alert">
                            <AlertIcon size={16} />
                            <span>{error}</span>
                        </div>
                    )}

                    <button type="submit" className="btn primary auth-submit" disabled={loading}>
                        {loading ? 'Verifying...' : 'Admin Sign In'}
                    </button>
                </form>

                <div className="auth-footer-link">
                    <Link to="/login">&larr; Back to User Login</Link>
                </div>
            </div>
        </div>
    );
}
