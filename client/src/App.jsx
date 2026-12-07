import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './components/Toast';
import ProtectedRoute from './components/ProtectedRoute';
import AdminProtectedRoute from './components/AdminProtectedRoute';
import PharmacistProtectedRoute from './components/PharmacistProtectedRoute';
import EmergencyCall from './components/EmergencyCall';
import Login from './pages/Login';
import AdminLogin from './pages/AdminLogin';
import PharmacistLogin from './pages/PharmacistLogin';
import Home from './pages/Home';
import Doctors from './pages/Doctors';
import Appointments from './pages/Appointments';
import Pharmacy from './pages/Pharmacy';
import Admin from './pages/Admin';
import PharmacistDashboard from './pages/PharmacistDashboard';
import AboutUs from './pages/AboutUs';
import FAQ from './pages/FAQ';
import ContactUs from './pages/ContactUs';
import TermsConditions from './pages/TermsConditions';
import PrivacyPolicy from './pages/PrivacyPolicy';

export default function App() {
    return (
        <ThemeProvider>
            <ToastProvider>
                <AuthProvider>
                    <EmergencyCall />
                    <BrowserRouter>
                        <Routes>
                            <Route path="/login" element={<Login initialTab="login" />} />
                            <Route path="/register" element={<Login initialTab="register" />} />
                            <Route path="/terms" element={<TermsConditions />} />
                            <Route path="/privacy" element={<PrivacyPolicy />} />
                            <Route path="/admin-login" element={<AdminLogin />} />
                            <Route path="/pharmacist-login" element={<PharmacistLogin />} />

                            <Route
                                path="/"
                                element={
                                    <ProtectedRoute>
                                        <Home />
                                    </ProtectedRoute>
                                }
                            />

                            <Route
                                path="/doctors"
                                element={
                                    <ProtectedRoute>
                                        <Doctors />
                                    </ProtectedRoute>
                                }
                            />

                            <Route
                                path="/appointments"
                                element={
                                    <ProtectedRoute>
                                        <Appointments />
                                    </ProtectedRoute>
                                }
                            />

                            <Route
                                path="/pharmacy"
                                element={
                                    <ProtectedRoute>
                                        <Pharmacy />
                                    </ProtectedRoute>
                                }
                            />

                            <Route
                                path="/about"
                                element={
                                    <ProtectedRoute>
                                        <AboutUs />
                                    </ProtectedRoute>
                                }
                            />

                            <Route
                                path="/faq"
                                element={
                                    <ProtectedRoute>
                                        <FAQ />
                                    </ProtectedRoute>
                                }
                            />

                            <Route
                                path="/contact"
                                element={
                                    <ProtectedRoute>
                                        <ContactUs />
                                    </ProtectedRoute>
                                }
                            />

                            <Route
                                path="/admin"
                                element={
                                    <AdminProtectedRoute>
                                        <Admin />
                                    </AdminProtectedRoute>
                                }
                            />

                            <Route
                                path="/pharmacist"
                                element={
                                    <PharmacistProtectedRoute>
                                        <PharmacistDashboard />
                                    </PharmacistProtectedRoute>
                                }
                            />

                            {/* Catch-all -> redirect to home */}
                            <Route path="*" element={<Navigate to="/" replace />} />
                        </Routes>
                    </BrowserRouter>
                </AuthProvider>
            </ToastProvider>
        </ThemeProvider>
    );
}
