import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { AdminAuth, AdminAppointments, AdminStats, AdminDoctors, AdminPatients } from '../services/adminApi';
import ThemeToggle from '../components/ThemeToggle';
import ConfirmDialog from '../components/ConfirmDialog';
import { useToast } from '../components/Toast';
import {
    ActivityIcon,
    StethoscopeIcon,
    UsersIcon,
    CalendarIcon,
    ClockIcon,
    CheckIcon,
    XIcon,
    PlusIcon,
    EditIcon,
    TrashIcon,
    EyeIcon,
    LogOutIcon,
    MenuIcon,
    ShieldIcon,
    StarIcon,
} from '../components/Icons';

const DEPARTMENTS = [
    'Cardiology',
    'Orthopedics',
    'Dermatology',
    'Neurology',
    'Pediatrics',
    'General Medicine',
    'Gynecology',
    'ENT',
];

function getStatusBadgeClass(status = '') {
    const s = status.toLowerCase();
    if (s === 'confirmed' || s === 'available') return 'confirmed';
    if (s === 'completed') return 'completed';
    if (s === 'pending' || s === 'on leave') return 'pending';
    return 'cancelled';
}

export default function AdminPage() {
    const navigate = useNavigate();
    const { showToast } = useToast();
    const adminUser = AdminAuth.getUser();

    const [activeTab, setActiveTab] = useState('overview');
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

    // Overview States
    const [stats, setStats] = useState(null);
    const [activity, setActivity] = useState([]);
    const [appointments, setAppointments] = useState([]);
    const [filterStatus, setFilterStatus] = useState('');
    const [loadingAppts, setLoadingAppts] = useState(true);
    const [actionLoading, setActionLoading] = useState({});

    // Doctor Management States
    const [doctors, setDoctors] = useState([]);
    const [searchDoc, setSearchDoc] = useState('');
    const [filterDept, setFilterDept] = useState('');
    const [loadingDocs, setLoadingDocs] = useState(false);
    const [showDocModal, setShowDocModal] = useState(false);
    const [docModalMode, setDocModalMode] = useState('add');
    const [currentDoc, setCurrentDoc] = useState(null);
    const [savingDoc, setSavingDoc] = useState(false);
    const [docForm, setDocForm] = useState({
        name: '',
        specialty: 'General Medicine',
        designation: '',
        location: '',
        email: '',
        phone: '',
        availability_status: 'Available',
        photo_url: '',
    });

    // Patient Management States
    const [patients, setPatients] = useState([]);
    const [searchPat, setSearchPat] = useState('');
    const [loadingPats, setLoadingPats] = useState(false);
    const [showPatModal, setShowPatModal] = useState(false);
    const [selectedPatient, setSelectedPatient] = useState(null);
    const [patientAppointments, setPatientAppointments] = useState([]);
    const [loadingPatDetails, setLoadingPatDetails] = useState(false);

    // Confirmation Dialog State
    const [confirmState, setConfirmState] = useState({
        isOpen: false,
        title: '',
        message: '',
        confirmLabel: 'Confirm',
        loading: false,
        onConfirm: null,
    });

    useEffect(() => {
        const onKeyDown = (e) => {
            if (e.key === 'Escape') {
                if (showDocModal && !savingDoc) setShowDocModal(false);
                if (showPatModal) setShowPatModal(false);
            }
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [showDocModal, savingDoc, showPatModal]);

    const loadStats = useCallback(async () => {
        try {
            const { stats: s } = await AdminStats.stats();
            setStats(s);
        } catch {
            // Handled silently on initial poll
        }
    }, []);

    const loadActivity = useCallback(async () => {
        try {
            const { activity: a } = await AdminStats.activity();
            setActivity(a || []);
        } catch {
            // Handled silently
        }
    }, []);

    const loadAllAppointments = useCallback(async (status = '') => {
        setLoadingAppts(true);
        try {
            const params = status ? { status } : {};
            const { appointments: list } = await AdminAppointments.getAll(params);
            setAppointments(list || []);
        } catch {
            setAppointments([]);
        } finally {
            setLoadingAppts(false);
        }
    }, []);

    const loadDoctors = useCallback(async () => {
        setLoadingDocs(true);
        try {
            const { doctors: list } = await AdminDoctors.getAll();
            setDoctors(list || []);
        } catch {
            setDoctors([]);
        } finally {
            setLoadingDocs(false);
        }
    }, []);

    const loadPatients = useCallback(async () => {
        setLoadingPats(true);
        try {
            const { patients: list } = await AdminPatients.getAll();
            setPatients(list || []);
        } catch {
            setPatients([]);
        } finally {
            setLoadingPats(false);
        }
    }, []);

    useEffect(() => {
        loadStats();
        loadActivity();
        loadAllAppointments();
        loadDoctors();
        loadPatients();
    }, [loadStats, loadActivity, loadAllAppointments, loadDoctors, loadPatients]);

    useEffect(() => {
        if (activeTab === 'overview') {
            loadStats();
            loadAllAppointments(filterStatus);
        } else if (activeTab === 'doctors') {
            loadDoctors();
        } else if (activeTab === 'patients') {
            loadPatients();
        }
    }, [activeTab, loadStats, loadAllAppointments, loadDoctors, loadPatients, filterStatus]);

    const handleApprove = async (id) => {
        setActionLoading((prev) => ({ ...prev, [id]: 'approve' }));
        try {
            await AdminAppointments.approve(id);
            setAppointments((prev) =>
                prev.map((a) => (a.id === id ? { ...a, status: 'confirmed' } : a))
            );
            loadStats();
            showToast('Appointment approved.', 'success');
        } catch {
            showToast('Failed to approve appointment.', 'error');
        } finally {
            setActionLoading((prev) => {
                const n = { ...prev };
                delete n[id];
                return n;
            });
        }
    };

    const handleReject = async (id) => {
        setActionLoading((prev) => ({ ...prev, [id]: 'reject' }));
        try {
            await AdminAppointments.reject(id);
            setAppointments((prev) =>
                prev.map((a) => (a.id === id ? { ...a, status: 'cancelled' } : a))
            );
            loadStats();
            showToast('Appointment rejected.', 'success');
        } catch {
            showToast('Failed to reject appointment.', 'error');
        } finally {
            setActionLoading((prev) => {
                const n = { ...prev };
                delete n[id];
                return n;
            });
        }
    };

    const handleLogout = () => {
        AdminAuth.logout();
        navigate('/admin-login', { replace: true });
    };

    const handleOpenAddDoc = () => {
        setDocForm({
            name: '',
            specialty: 'General Medicine',
            designation: '',
            location: '',
            email: '',
            phone: '',
            availability_status: 'Available',
            photo_url: '',
        });
        setDocModalMode('add');
        setCurrentDoc(null);
        setShowDocModal(true);
    };

    const handleOpenEditDoc = (doc) => {
        setDocForm({
            name: doc.name || '',
            specialty: doc.specialty || 'General Medicine',
            designation: doc.designation || '',
            location: doc.location || '',
            email: doc.email || '',
            phone: doc.phone || '',
            availability_status: doc.availability_status || 'Available',
            photo_url: doc.photo_url || '',
        });
        setDocModalMode('edit');
        setCurrentDoc(doc);
        setShowDocModal(true);
    };

    const handleDocFormChange = (e) => {
        const { name, value } = e.target;
        setDocForm((prev) => ({ ...prev, [name]: value }));
    };

    const handleImageUpload = (e) => {
        const file = e.target.files[0];
        if (!file) return;

        if (file.size > 2 * 1024 * 1024) {
            showToast('Profile photo must be smaller than 2MB.', 'error');
            return;
        }

        const reader = new FileReader();
        reader.onloadend = () => {
            setDocForm((prev) => ({ ...prev, photo_url: reader.result }));
        };
        reader.readAsDataURL(file);
    };

    const handleSaveDoctor = async (e) => {
        e.preventDefault();
        setSavingDoc(true);
        try {
            if (docModalMode === 'add') {
                await AdminDoctors.create(docForm);
                showToast('Doctor added successfully.', 'success');
            } else {
                await AdminDoctors.update(currentDoc.id, docForm);
                showToast('Doctor updated successfully.', 'success');
            }
            setShowDocModal(false);
            loadDoctors();
            loadStats();
        } catch (err) {
            showToast(err.message || 'Failed to save doctor.', 'error');
        } finally {
            setSavingDoc(false);
        }
    };

    const handleDeleteDoctor = (id, name) => {
        setConfirmState({
            isOpen: true,
            title: 'Delete Doctor',
            message: `Are you sure you want to delete ${name}? This will also remove their scheduled appointments.`,
            confirmLabel: 'Delete Doctor',
            loading: false,
            onConfirm: async () => {
                setConfirmState((s) => ({ ...s, loading: true }));
                try {
                    await AdminDoctors.delete(id);
                    showToast('Doctor deleted successfully.', 'success');
                    setConfirmState((s) => ({ ...s, isOpen: false, loading: false }));
                    loadDoctors();
                    loadStats();
                } catch {
                    showToast('Failed to delete doctor.', 'error');
                    setConfirmState((s) => ({ ...s, loading: false }));
                }
            },
        });
    };

    const handleViewPatientDetails = async (id) => {
        setLoadingPatDetails(true);
        try {
            const { patient, appointments: appts } = await AdminPatients.getById(id);
            setSelectedPatient(patient);
            setPatientAppointments(appts || []);
            setShowPatModal(true);
        } catch {
            showToast('Failed to load patient details.', 'error');
        } finally {
            setLoadingPatDetails(false);
        }
    };

    const handleDeletePatient = (id, name) => {
        setConfirmState({
            isOpen: true,
            title: 'Delete Patient Account',
            message: `Deleting ${name}'s account will permanently remove their profile and cancel all booked appointments. Continue?`,
            confirmLabel: 'Delete Account',
            loading: false,
            onConfirm: async () => {
                setConfirmState((s) => ({ ...s, loading: true }));
                try {
                    await AdminPatients.delete(id);
                    showToast('Patient account deleted successfully.', 'success');
                    setConfirmState((s) => ({ ...s, isOpen: false, loading: false }));
                    loadPatients();
                    loadStats();
                } catch {
                    showToast('Failed to delete patient account.', 'error');
                    setConfirmState((s) => ({ ...s, loading: false }));
                }
            },
        });
    };

    const filteredDoctors = doctors.filter((doc) => {
        const matchesSearch = doc.name.toLowerCase().includes(searchDoc.toLowerCase());
        const matchesDept = filterDept ? doc.specialty === filterDept : true;
        return matchesSearch && matchesDept;
    });

    const filteredPatients = patients.filter((pat) => {
        const term = searchPat.toLowerCase();
        return (
            pat.name.toLowerCase().includes(term) ||
            (pat.email || '').toLowerCase().includes(term) ||
            (pat.phone || '').includes(term)
        );
    });

    return (
        <div className="admin-shell">
            <aside className="admin-sidebar">
                <div className="admin-sidebar-head">
                    <div className="admin-brand">
                        <span className="admin-brand-icon">
                            <ShieldIcon size={18} />
                        </span>
                        <div>
                            <h1>Hospital Admin</h1>
                            <span className="admin-brand-email">{adminUser?.email}</span>
                        </div>
                    </div>
                    <button
                        type="button"
                        className="hamburger-toggle admin-mobile-toggle"
                        onClick={() => setMobileMenuOpen((o) => !o)}
                        aria-label="Toggle admin navigation"
                        aria-expanded={mobileMenuOpen}
                    >
                        {mobileMenuOpen ? <XIcon size={18} /> : <MenuIcon size={18} />}
                    </button>
                </div>

                <nav className={`admin-nav${mobileMenuOpen ? '' : ' is-collapsed'}`} aria-label="Admin sections">
                    {[
                        { id: 'overview', label: 'Dashboard Overview', icon: <ActivityIcon size={17} /> },
                        { id: 'doctors', label: 'Doctor Management', icon: <StethoscopeIcon size={17} /> },
                        { id: 'patients', label: 'Patient Management', icon: <UsersIcon size={17} /> },
                    ].map((tab) => (
                        <button
                            key={tab.id}
                            type="button"
                            className={`admin-nav-btn${activeTab === tab.id ? ' active' : ''}`}
                            onClick={() => {
                                setActiveTab(tab.id);
                                setMobileMenuOpen(false);
                            }}
                        >
                            {tab.icon}
                            <span>{tab.label}</span>
                        </button>
                    ))}

                    <div className="admin-nav-footer">
                        <button
                            type="button"
                            className="btn danger-soft"
                            onClick={handleLogout}
                        >
                            <LogOutIcon size={15} />
                            <span>Logout</span>
                        </button>
                    </div>
                </nav>
            </aside>

            <div className="admin-main">
                <header className="admin-topbar">
                    <h2 className="admin-topbar-title">
                        {activeTab === 'overview'
                            ? 'Dashboard Overview'
                            : activeTab === 'doctors'
                            ? 'Doctor Management'
                            : 'Patient Management'}
                    </h2>
                    <div className="admin-topbar-right">
                        <span className="admin-date">
                            <CalendarIcon size={15} />
                            <span>
                                {new Date().toLocaleDateString(undefined, {
                                    weekday: 'long',
                                    year: 'numeric',
                                    month: 'long',
                                    day: 'numeric',
                                })}
                            </span>
                        </span>
                        <ThemeToggle />
                    </div>
                </header>

                <main className="admin-content">
                    {activeTab === 'overview' && (
                        <div>
                            <div className="admin-stats-grid">
                                {[
                                    { icon: <StethoscopeIcon size={20} />, label: 'Total Doctors', value: stats?.totalDoctors },
                                    { icon: <UsersIcon size={20} />, label: 'Registered Patients', value: stats?.totalUsers },
                                    { icon: <CalendarIcon size={20} />, label: "Today's Appointments", value: stats?.todayAppointments },
                                    { icon: <ClockIcon size={20} />, label: 'Pending Approvals', value: stats?.pendingAppointments },
                                    { icon: <CheckIcon size={20} />, label: 'Confirmed Bookings', value: stats?.confirmedAppointments },
                                    { icon: <ActivityIcon size={20} />, label: 'Total Appointments', value: stats?.totalAppointments },
                                ].map(({ icon, label, value }) => (
                                    <div key={label} className="admin-stat-card">
                                        <div className="admin-stat-icon">{icon}</div>
                                        <div>
                                            <div className="admin-stat-value">{value ?? '—'}</div>
                                            <div className="admin-stat-label">{label}</div>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            <div className="admin-panel">
                                <div className="admin-panel-head">
                                    <h3>
                                        <CalendarIcon size={17} />
                                        <span>All Booked Appointments</span>
                                    </h3>
                                    <select
                                        className="admin-select"
                                        aria-label="Filter appointments by status"
                                        value={filterStatus}
                                        onChange={(e) => {
                                            setFilterStatus(e.target.value);
                                            loadAllAppointments(e.target.value);
                                        }}
                                    >
                                        <option value="">All Statuses</option>
                                        <option value="pending">Pending</option>
                                        <option value="confirmed">Confirmed</option>
                                        <option value="cancelled">Cancelled</option>
                                        <option value="completed">Completed</option>
                                    </select>
                                </div>

                                {loadingAppts ? (
                                    <div className="state-panel">
                                        <p>Fetching appointments records...</p>
                                    </div>
                                ) : appointments.length === 0 ? (
                                    <div className="state-panel">
                                        <p>No appointments booked.</p>
                                    </div>
                                ) : (
                                    <div className="admin-table-wrap">
                                        <table className="admin-table">
                                            <thead>
                                                <tr>
                                                    <th>Patient Info</th>
                                                    <th>Doctor Assigned</th>
                                                    <th>Scheduled Time</th>
                                                    <th>Status</th>
                                                    <th>Actions</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {appointments.map((a) => {
                                                    const busy = actionLoading[a.id];
                                                    return (
                                                        <tr key={a.id}>
                                                            <td>
                                                                <div className="admin-cell-primary">{a.patient_name}</div>
                                                                <div className="admin-cell-secondary">{a.patient_phone}</div>
                                                            </td>
                                                            <td>
                                                                <div className="admin-cell-primary">{a.doctor_name}</div>
                                                                <span className="admin-specialty-tag">{a.specialty}</span>
                                                            </td>
                                                            <td>
                                                                <div className="admin-cell-primary">{a.date}</div>
                                                                <div className="admin-cell-secondary">{a.time?.substring(0, 5)}</div>
                                                            </td>
                                                            <td>
                                                                <span className={`status-badge ${getStatusBadgeClass(a.status)}`}>
                                                                    {a.status}
                                                                </span>
                                                            </td>
                                                            <td>
                                                                {a.status === 'pending' ? (
                                                                    <div className="admin-row-actions">
                                                                        <button
                                                                            type="button"
                                                                            className="btn primary btn-sm"
                                                                            onClick={() => handleApprove(a.id)}
                                                                            disabled={!!busy}
                                                                        >
                                                                            <CheckIcon size={14} />
                                                                            <span>{busy === 'approve' ? 'Approving...' : 'Approve'}</span>
                                                                        </button>
                                                                        <button
                                                                            type="button"
                                                                            className="btn danger-soft btn-sm"
                                                                            onClick={() => handleReject(a.id)}
                                                                            disabled={!!busy}
                                                                        >
                                                                            <XIcon size={14} />
                                                                            <span>{busy === 'reject' ? 'Rejecting...' : 'Reject'}</span>
                                                                        </button>
                                                                    </div>
                                                                ) : (
                                                                    <span className="admin-cell-secondary">Processed</span>
                                                                )}
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </div>

                            {activity.length > 0 && (
                                <div className="admin-panel">
                                    <div className="admin-panel-head">
                                        <h3>
                                            <ActivityIcon size={17} />
                                            <span>System Activity Log</span>
                                        </h3>
                                    </div>
                                    <div>
                                        {activity.map((a, i) => (
                                            <div key={i} className="admin-activity-item">
                                                <span className="admin-activity-icon">
                                                    {a.type === 'appointment' ? <CalendarIcon size={16} /> : <StethoscopeIcon size={16} />}
                                                </span>
                                                <div>
                                                    <div className="admin-cell-primary">{a.text}</div>
                                                    <div className="admin-cell-secondary">
                                                        {a.status && <span>Status: {a.status} &bull; </span>}
                                                        {new Date(a.time).toLocaleString()}
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {activeTab === 'doctors' && (
                        <div>
                            <div className="admin-toolbar">
                                <div className="admin-toolbar-filters">
                                    <input
                                        type="text"
                                        className="admin-input"
                                        aria-label="Search doctor by name"
                                        placeholder="Search doctor by name..."
                                        value={searchDoc}
                                        onChange={(e) => setSearchDoc(e.target.value)}
                                    />
                                    <select
                                        className="admin-select"
                                        aria-label="Filter doctors by department"
                                        value={filterDept}
                                        onChange={(e) => setFilterDept(e.target.value)}
                                    >
                                        <option value="">All Departments</option>
                                        {DEPARTMENTS.map((d) => (
                                            <option key={d} value={d}>{d}</option>
                                        ))}
                                    </select>
                                </div>
                                <button type="button" className="btn primary" onClick={handleOpenAddDoc}>
                                    <PlusIcon size={16} />
                                    <span>Add New Doctor</span>
                                </button>
                            </div>

                            {loadingDocs ? (
                                <div className="state-panel">
                                    <p>Loading doctors roster...</p>
                                </div>
                            ) : filteredDoctors.length === 0 ? (
                                <div className="state-panel">
                                    <h4>No doctors found</h4>
                                    <p>Try clearing filters or add a new doctor above.</p>
                                </div>
                            ) : (
                                <div className="admin-panel">
                                    <div className="admin-table-wrap">
                                        <table className="admin-table">
                                            <thead>
                                                <tr>
                                                    <th>Doctor Profile</th>
                                                    <th>Contact</th>
                                                    <th>Location</th>
                                                    <th>Specialization</th>
                                                    <th>Status</th>
                                                    <th>Actions</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {filteredDoctors.map((doc) => {
                                                    const initials =
                                                        doc.initials ||
                                                        doc.name
                                                            .replace('Dr. ', '')
                                                            .split(' ')
                                                            .map((n) => n[0])
                                                            .join('')
                                                            .toUpperCase();
                                                    const statusText = doc.availability_status || 'Available';
                                                    return (
                                                        <tr key={doc.id}>
                                                            <td>
                                                                <div className="doc-card-head">
                                                                    {doc.photo_url ? (
                                                                        <img src={doc.photo_url} alt={doc.name} className="avatar" />
                                                                    ) : (
                                                                        <div className="avatar">{initials}</div>
                                                                    )}
                                                                    <div>
                                                                        <div className="admin-cell-primary">{doc.name}</div>
                                                                        <span className="admin-specialty-tag">{doc.specialty}</span>
                                                                    </div>
                                                                </div>
                                                            </td>
                                                            <td>
                                                                <div className="admin-cell-primary">{doc.email || '—'}</div>
                                                                <div className="admin-cell-secondary">{doc.phone || '—'}</div>
                                                            </td>
                                                            <td>{doc.location}</td>
                                                            <td>
                                                                <div className="admin-cell-primary">{doc.designation || 'Specialist'}</div>
                                                                <div className="admin-cell-secondary" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                                                                    <StarIcon size={12} />
                                                                    <span>{doc.rating || '4.5'}</span>
                                                                </div>
                                                            </td>
                                                            <td>
                                                                <span className={`status-badge ${getStatusBadgeClass(statusText)}`}>
                                                                    {statusText}
                                                                </span>
                                                            </td>
                                                            <td>
                                                                <div className="admin-row-actions">
                                                                    <button
                                                                        type="button"
                                                                        className="btn ghost btn-sm"
                                                                        onClick={() => handleOpenEditDoc(doc)}
                                                                    >
                                                                        <EditIcon size={14} />
                                                                        <span>Edit</span>
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        className="btn danger-soft btn-sm"
                                                                        onClick={() => handleDeleteDoctor(doc.id, doc.name)}
                                                                    >
                                                                        <TrashIcon size={14} />
                                                                        <span>Delete</span>
                                                                    </button>
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {activeTab === 'patients' && (
                        <div>
                            <div className="admin-toolbar">
                                <div className="admin-toolbar-filters">
                                    <input
                                        type="text"
                                        className="admin-input"
                                        aria-label="Search patient by name, email, or phone number"
                                        placeholder="Search patient by name, email, or phone number..."
                                        value={searchPat}
                                        onChange={(e) => setSearchPat(e.target.value)}
                                    />
                                </div>
                            </div>

                            {loadingPats ? (
                                <div className="state-panel">
                                    <p>Loading patient database...</p>
                                </div>
                            ) : filteredPatients.length === 0 ? (
                                <div className="state-panel">
                                    <h4>No patients found</h4>
                                    <p>Try refining your search query.</p>
                                </div>
                            ) : (
                                <div className="admin-panel">
                                    <div className="admin-table-wrap">
                                        <table className="admin-table">
                                            <thead>
                                                <tr>
                                                    <th>Patient Name</th>
                                                    <th>Email Address</th>
                                                    <th>Phone Number</th>
                                                    <th>Date Registered</th>
                                                    <th>Actions</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {filteredPatients.map((pat) => (
                                                    <tr key={pat.id}>
                                                        <td className="admin-cell-primary">{pat.name}</td>
                                                        <td>{pat.email}</td>
                                                        <td>{pat.phone || '—'}</td>
                                                        <td>{new Date(pat.created_at).toLocaleDateString()}</td>
                                                        <td>
                                                            <div className="admin-row-actions">
                                                                <button
                                                                    type="button"
                                                                    className="btn ghost btn-sm"
                                                                    onClick={() => handleViewPatientDetails(pat.id)}
                                                                    disabled={loadingPatDetails}
                                                                >
                                                                    <EyeIcon size={14} />
                                                                    <span>Details</span>
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    className="btn danger-soft btn-sm"
                                                                    onClick={() => handleDeletePatient(pat.id, pat.name)}
                                                                >
                                                                    <TrashIcon size={14} />
                                                                    <span>Delete</span>
                                                                </button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </main>
            </div>

            {showDocModal && (
                <div className="modal" role="dialog" aria-modal="true" aria-labelledby="doc-modal-title">
                    <div className="modal-overlay" onClick={!savingDoc ? () => setShowDocModal(false) : undefined} />
                    <div className="modal-content">
                        <div className="modal-header">
                            <h3 id="doc-modal-title">
                                {docModalMode === 'add' ? 'Add New Doctor Profile' : `Edit ${currentDoc?.name}`}
                            </h3>
                            <button
                                type="button"
                                className="modal-close"
                                onClick={() => setShowDocModal(false)}
                                aria-label="Close doctor modal"
                            >
                                <XIcon size={18} />
                            </button>
                        </div>

                        <form className="booking-form" onSubmit={handleSaveDoctor}>
                            <div className="admin-modal-grid">
                                <div className="form-group admin-modal-span-2">
                                    <label htmlFor="doc-name">Doctor Name *</label>
                                    <input
                                        id="doc-name"
                                        type="text"
                                        name="name"
                                        required
                                        placeholder="e.g. Dr. Sarah Sharma"
                                        value={docForm.name}
                                        onChange={handleDocFormChange}
                                    />
                                </div>

                                <div className="form-group">
                                    <label htmlFor="doc-specialty">Department *</label>
                                    <select
                                        id="doc-specialty"
                                        name="specialty"
                                        required
                                        value={docForm.specialty}
                                        onChange={handleDocFormChange}
                                    >
                                        {DEPARTMENTS.map((d) => (
                                            <option key={d} value={d}>{d}</option>
                                        ))}
                                    </select>
                                </div>

                                <div className="form-group">
                                    <label htmlFor="doc-designation">Specialization *</label>
                                    <input
                                        id="doc-designation"
                                        type="text"
                                        name="designation"
                                        required
                                        placeholder="e.g. Cardiologist"
                                        value={docForm.designation}
                                        onChange={handleDocFormChange}
                                    />
                                </div>

                                <div className="form-group">
                                    <label htmlFor="doc-location">Location (City) *</label>
                                    <input
                                        id="doc-location"
                                        type="text"
                                        name="location"
                                        required
                                        placeholder="e.g. Mumbai"
                                        value={docForm.location}
                                        onChange={handleDocFormChange}
                                    />
                                </div>

                                <div className="form-group">
                                    <label htmlFor="doc-status">Availability Status</label>
                                    <select
                                        id="doc-status"
                                        name="availability_status"
                                        value={docForm.availability_status}
                                        onChange={handleDocFormChange}
                                    >
                                        <option value="Available">Available</option>
                                        <option value="Unavailable">Unavailable</option>
                                        <option value="On Leave">On Leave</option>
                                    </select>
                                </div>

                                <div className="form-group">
                                    <label htmlFor="doc-email">Email Address</label>
                                    <input
                                        id="doc-email"
                                        type="email"
                                        name="email"
                                        placeholder="doctor@hospital.com"
                                        value={docForm.email}
                                        onChange={handleDocFormChange}
                                    />
                                </div>

                                <div className="form-group">
                                    <label htmlFor="doc-phone">Phone Number</label>
                                    <input
                                        id="doc-phone"
                                        type="text"
                                        name="phone"
                                        placeholder="+91 9876543210"
                                        value={docForm.phone}
                                        onChange={handleDocFormChange}
                                    />
                                </div>

                                <div className="form-group admin-modal-span-2">
                                    <label htmlFor="doc-photo">Profile Image (Max 2MB)</label>
                                    <input
                                        id="doc-photo"
                                        type="file"
                                        accept="image/*"
                                        onChange={handleImageUpload}
                                    />
                                    {docForm.photo_url && (
                                        <div className="doc-card-head" style={{ marginTop: '0.5rem' }}>
                                            <img src={docForm.photo_url} alt="Preview" className="avatar" />
                                            <button
                                                type="button"
                                                className="btn ghost btn-sm"
                                                onClick={() => setDocForm((p) => ({ ...p, photo_url: '' }))}
                                            >
                                                Remove Photo
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div className="form-actions">
                                <button type="button" className="btn ghost" onClick={() => setShowDocModal(false)} disabled={savingDoc}>
                                    Cancel
                                </button>
                                <button type="submit" className="btn primary" disabled={savingDoc}>
                                    {savingDoc ? 'Saving...' : docModalMode === 'add' ? 'Save Doctor' : 'Save Changes'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {showPatModal && selectedPatient && (
                <div className="modal" role="dialog" aria-modal="true" aria-labelledby="pat-modal-title">
                    <div className="modal-overlay" onClick={() => setShowPatModal(false)} />
                    <div className="modal-content">
                        <div className="modal-header">
                            <h3 id="pat-modal-title">Patient Account Profile</h3>
                            <button
                                type="button"
                                className="modal-close"
                                onClick={() => setShowPatModal(false)}
                                aria-label="Close patient modal"
                            >
                                <XIcon size={18} />
                            </button>
                        </div>

                        <div className="patient-profile-grid">
                            <div>
                                <div className="patient-profile-label">Patient Name</div>
                                <div className="patient-profile-val">{selectedPatient.name}</div>
                            </div>
                            <div>
                                <div className="patient-profile-label">Email Address</div>
                                <div className="patient-profile-val">{selectedPatient.email}</div>
                            </div>
                            <div>
                                <div className="patient-profile-label">Phone Number</div>
                                <div className="patient-profile-val">{selectedPatient.phone || 'Not provided'}</div>
                            </div>
                            <div>
                                <div className="patient-profile-label">Account Created</div>
                                <div className="patient-profile-val">
                                    {new Date(selectedPatient.created_at).toLocaleString()}
                                </div>
                            </div>
                        </div>

                        <h4 style={{ marginBottom: '0.75rem', fontSize: '0.9rem' }}>
                            Appointment Booking History
                        </h4>

                        {patientAppointments.length === 0 ? (
                            <div className="state-panel">
                                <p>No appointments scheduled by this patient yet.</p>
                            </div>
                        ) : (
                            <div className="patient-history-list">
                                {patientAppointments.map((appt) => (
                                    <div key={appt.id} className="patient-history-item">
                                        <div>
                                            <div className="admin-cell-primary">{appt.doctor_name}</div>
                                            <span className="admin-specialty-tag">{appt.specialty}</span>
                                            <div className="admin-cell-secondary">
                                                {appt.date} &bull; {appt.time?.substring(0, 5)}
                                            </div>
                                        </div>
                                        <span className={`status-badge ${getStatusBadgeClass(appt.status)}`}>
                                            {appt.status}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        )}

                        <div className="form-actions" style={{ marginTop: '1.25rem' }}>
                            <button type="button" className="btn primary" onClick={() => setShowPatModal(false)}>
                                Close Profile
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <ConfirmDialog
                isOpen={confirmState.isOpen}
                title={confirmState.title}
                message={confirmState.message}
                confirmLabel={confirmState.confirmLabel}
                variant="danger"
                loading={confirmState.loading}
                onConfirm={confirmState.onConfirm}
                onCancel={() => setConfirmState((s) => ({ ...s, isOpen: false }))}
            />
        </div>
    );
}
