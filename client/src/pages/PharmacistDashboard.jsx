import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { PharmacistAuth, PharmacistApi, PharmacyManageApi } from '../services/pharmacyApi';
import ThemeToggle from '../components/ThemeToggle';
import { useToast } from '../components/Toast';
import {
    RxStatusBadge,
    SecurePrescriptionPreview,
    DELIVERY_STEPS,
    getMedicineImageUrl,
} from '../components/PharmacyComponents';
import '../styles/pharmacy.css';

export default function PharmacistDashboard() {
    const navigate = useNavigate();
    const { showToast } = useToast();
    const pharmacist = PharmacistAuth.getUser();

    const [activeTab, setActiveTab] = useState('prescriptions');

    // Prescriptions queue
    const [rxList, setRxList] = useState([]);
    const [rxStatusFilter, setRxStatusFilter] = useState('');
    const [suspiciousOnly, setSuspiciousOnly] = useState(false);
    const [rxSearch, setRxSearch] = useState('');
    const [rxPage, setRxPage] = useState(1);
    const [rxTotal, setRxTotal] = useState(0);
    const [selectedRx, setSelectedRx] = useState(null);
    const [catalogMeds, setCatalogMeds] = useState([]);

    // Verification form
    const [decision, setDecision] = useState('approve');
    const [verificationNotes, setVerificationNotes] = useState('');
    const [rejectionReason, setRejectionReason] = useState('');
    const [expiresAt, setExpiresAt] = useState('');
    const [approvedItems, setApprovedItems] = useState([
        { medicineId: '', prescribedName: '', strength: '', dosage: '', frequency: '', duration: '', approvedQuantity: 1, allowGenericEquivalent: false },
    ]);
    const [submittingVerify, setSubmittingVerify] = useState(false);

    // Inventory
    const [inventory, setInventory] = useState([]);
    const [invSearch, setInvSearch] = useState('');
    const [newItem, setNewItem] = useState({
        name: '',
        category: 'prescription_medicine',
        sub_category: '',
        strength: '',
        price: '',
        stock_quantity: 50,
    });

    // Orders
    const [orders, setOrders] = useState([]);
    const [orderSearch, setOrderSearch] = useState('');
    const [orderStatusFilter, setOrderStatusFilter] = useState('');

    // Audit logs
    const [auditLogs, setAuditLogs] = useState([]);

    const loadPrescriptions = useCallback(async () => {
        try {
            const res = await PharmacistApi.getPrescriptions({
                status: rxStatusFilter,
                suspiciousOnly,
                search: rxSearch,
                page: rxPage,
                limit: 10,
            });
            setRxList(res.items || []);
            setRxTotal(res.total || 0);
        } catch (err) {
            showToast(err.message || 'Failed to load prescriptions', 'error');
        }
    }, [rxStatusFilter, suspiciousOnly, rxSearch, rxPage, showToast]);

    const loadCatalogMeds = useCallback(async () => {
        try {
            const res = await PharmacistApi.getCatalogMedicines();
            setCatalogMeds(res.items || []);
        } catch {
            // ignore
        }
    }, []);

    const loadInventory = useCallback(async () => {
        try {
            const res = await PharmacyManageApi.getInventory({ search: invSearch, limit: 100 });
            setInventory(res.items || []);
        } catch (err) {
            showToast(err.message || 'Failed to load inventory', 'error');
        }
    }, [invSearch, showToast]);

    const loadOrders = useCallback(async () => {
        try {
            const res = await PharmacyManageApi.getOrders({
                search: orderSearch,
                status: orderStatusFilter,
                limit: 50,
            });
            setOrders(res.items || []);
        } catch (err) {
            showToast(err.message || 'Failed to load orders', 'error');
        }
    }, [orderSearch, orderStatusFilter, showToast]);

    const loadAuditLogs = useCallback(async () => {
        try {
            const res = await PharmacyManageApi.getAuditLogs({ limit: 50 });
            setAuditLogs(res.logs || []);
        } catch {
            // ignore
        }
    }, []);

    useEffect(() => {
        loadPrescriptions();
        loadCatalogMeds();
    }, [loadPrescriptions, loadCatalogMeds]);

    useEffect(() => {
        if (activeTab === 'inventory') loadInventory();
        if (activeTab === 'orders') loadOrders();
        if (activeTab === 'audit') loadAuditLogs();
    }, [activeTab, loadInventory, loadOrders, loadAuditLogs]);

    const openPrescriptionReview = async (rx) => {
        try {
            const res = await PharmacistApi.getPrescriptionById(rx.id);
            setSelectedRx(res.prescription);
            setDecision('approve');
            setVerificationNotes(res.prescription.verification_notes || '');
            setRejectionReason(res.prescription.rejection_reason || '');
            setExpiresAt(res.prescription.expires_at || '');
            if (res.approvedItems && res.approvedItems.length > 0) {
                setApprovedItems(
                    res.approvedItems.map((i) => ({
                        medicineId: String(i.medicine_id),
                        prescribedName: i.prescribed_name,
                        strength: i.strength || '',
                        dosage: i.dosage || '',
                        frequency: i.frequency || '',
                        duration: i.duration || '',
                        approvedQuantity: i.approved_quantity,
                        allowGenericEquivalent: Boolean(i.allow_generic_equivalent),
                    }))
                );
            } else {
                const extractedMeds = res.prescription.ai_extracted_data?.medicines || [];
                if (extractedMeds.length > 0) {
                    setApprovedItems(
                        extractedMeds.map((m) => ({
                            medicineId: '',
                            prescribedName: m.name || '',
                            strength: m.dosage || '',
                            dosage: m.dosage || '',
                            frequency: m.frequency || '',
                            duration: m.duration || '',
                            approvedQuantity: 1,
                            allowGenericEquivalent: false,
                        }))
                    );
                } else {
                    setApprovedItems([
                        { medicineId: '', prescribedName: '', strength: '', dosage: '', frequency: '', duration: '', approvedQuantity: 1, allowGenericEquivalent: false },
                    ]);
                }
            }
        } catch (err) {
            showToast(err.message || 'Failed to open prescription', 'error');
        }
    };

    const handleVerifySubmit = async (e) => {
        e.preventDefault();
        if (!selectedRx) return;
        setSubmittingVerify(true);
        try {
            const payload = {
                decision,
                notes: verificationNotes,
                rejectionReason,
                expiresAt: expiresAt || null,
                approvedItems:
                    decision === 'approve'
                        ? approvedItems.filter((i) => i.medicineId || (i.prescribedName && i.prescribedName.trim()))
                        : [],
            };
            await PharmacistApi.verifyPrescription(selectedRx.id, payload);
            showToast(`Prescription #${selectedRx.id} updated (${decision}).`, 'success');
            setSelectedRx(null);
            await loadPrescriptions();
        } catch (err) {
            showToast(err.message || 'Verification failed', 'error');
        } finally {
            setSubmittingVerify(false);
        }
    };

    const handleCreateInventoryItem = async (e) => {
        e.preventDefault();
        try {
            await PharmacyManageApi.createInventoryItem(newItem);
            showToast('Catalog item added.', 'success');
            setNewItem({ name: '', category: 'prescription_medicine', sub_category: '', strength: '', price: '', stock_quantity: 50 });
            loadInventory();
        } catch (err) {
            showToast(err.message || 'Failed to add item', 'error');
        }
    };

    const handleAdjustStock = async (item, delta) => {
        try {
            await PharmacyManageApi.updateInventoryItem(item.id, {
                stock_quantity: Math.max(0, item.stock_quantity + delta),
            });
            loadInventory();
        } catch (err) {
            showToast(err.message || 'Failed to update stock', 'error');
        }
    };

    const handleOrderStatusChange = async (orderId, nextStatus) => {
        try {
            await PharmacyManageApi.updateOrderStatus(orderId, nextStatus, `Updated by ${pharmacist?.name || 'Pharmacist'}`);
            showToast(`Order status updated to ${nextStatus}`, 'success');
            loadOrders();
        } catch (err) {
            showToast(err.message || 'Failed to update order status', 'error');
        }
    };

    return (
        <main className="pharmacy-page">
            <div className="container">
                <section className="pharmacy-hero">
                    <div>
                        <span className="hero-eyebrow">Licensed Pharmacist Console</span>
                        <h1>Prescription Verification &amp; Pharmacy Management</h1>
                        <p>
                            Logged in as <strong>{pharmacist?.name}</strong> • License: <strong>{pharmacist?.licenseNumber}</strong>
                        </p>
                    </div>
                    <div style={{ display: 'flex', gap: '0.65rem', alignItems: 'center' }}>
                        <ThemeToggle />
                        <button
                            type="button"
                            className="btn ghost"
                            onClick={() => {
                                PharmacistAuth.logout();
                                navigate('/pharmacist-login');
                            }}
                        >
                            Logout
                        </button>
                    </div>
                </section>

                <div className="pharmacy-tabs">
                    <button type="button" className={`pharmacy-tab ${activeTab === 'prescriptions' ? 'active' : ''}`} onClick={() => setActiveTab('prescriptions')}>
                        Prescriptions ({rxTotal})
                    </button>
                    <button type="button" className={`pharmacy-tab ${activeTab === 'inventory' ? 'active' : ''}`} onClick={() => setActiveTab('inventory')}>
                        Medicine &amp; Essentials Inventory
                    </button>
                    <button type="button" className={`pharmacy-tab ${activeTab === 'orders' ? 'active' : ''}`} onClick={() => setActiveTab('orders')}>
                        Orders &amp; Delivery
                    </button>
                    <button type="button" className={`pharmacy-tab ${activeTab === 'audit' ? 'active' : ''}`} onClick={() => setActiveTab('audit')}>
                        Audit Logs
                    </button>
                </div>

                {/* TAB 1: PRESCRIPTION VERIFICATION */}
                {activeTab === 'prescriptions' && (
                    <div className="pharmacy-card">
                        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '1rem', alignItems: 'center' }}>
                            <input
                                type="search"
                                placeholder="Search patient, email, doctor..."
                                value={rxSearch}
                                onChange={(e) => { setRxSearch(e.target.value); setRxPage(1); }}
                                style={{ padding: '0.55rem 0.85rem', borderRadius: '10px', border: '1px solid var(--border-subtle)', background: 'var(--glass-bg-nested)', color: 'var(--text-primary)', minWidth: '220px' }}
                            />
                            <select
                                value={rxStatusFilter}
                                onChange={(e) => { setRxStatusFilter(e.target.value); setRxPage(1); }}
                                style={{ padding: '0.55rem 0.85rem', borderRadius: '10px', border: '1px solid var(--border-subtle)', background: 'var(--glass-bg-nested)', color: 'var(--text-primary)' }}
                            >
                                <option value="">All Statuses</option>
                                <option value="Pending Verification">Pending Verification</option>
                                <option value="AI Screening Completed">AI Screening Completed</option>
                                <option value="Requires Pharmacist Review">Requires Pharmacist Review</option>
                                <option value="Verified by Pharmacist">Verified by Pharmacist</option>
                                <option value="Rejected">Rejected</option>
                                <option value="Expired">Expired</option>
                            </select>
                            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.9rem' }}>
                                <input type="checkbox" checked={suspiciousOnly} onChange={(e) => { setSuspiciousOnly(e.target.checked); setRxPage(1); }} />
                                Suspicious Indicators Only
                            </label>
                        </div>

                        <div className="pharmacy-table-wrap">
                            <table className="pharmacy-table">
                                <thead>
                                    <tr>
                                        <th>ID</th>
                                        <th>Patient</th>
                                        <th>Doctor (AI OCR)</th>
                                        <th>Suspicious Flags</th>
                                        <th>Status</th>
                                        <th>Uploaded</th>
                                        <th>Action</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {rxList.map((rx) => (
                                        <tr key={rx.id}>
                                            <td>#{rx.id}</td>
                                            <td>
                                                <strong>{rx.patient_account_name}</strong>
                                                <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>{rx.patient_account_email}</div>
                                            </td>
                                            <td>{rx.ai_extracted_data?.doctorName || 'Not extracted'}</td>
                                            <td>
                                                {(rx.ai_suspicious_flags || []).length > 0 ? (
                                                    <span className="rx-badge warning">{rx.ai_suspicious_flags.length} flag(s)</span>
                                                ) : (
                                                    <span className="rx-badge verified">None</span>
                                                )}
                                            </td>
                                            <td><RxStatusBadge status={rx.status} /></td>
                                            <td>{new Date(rx.created_at).toLocaleDateString()}</td>
                                            <td>
                                                <button type="button" className="btn primary" onClick={() => openPrescriptionReview(rx)}>
                                                    Review
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem' }}>
                            <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Page {rxPage} • Total {rxTotal}</span>
                            <div style={{ display: 'flex', gap: '0.5rem' }}>
                                <button type="button" className="btn ghost" disabled={rxPage <= 1} onClick={() => setRxPage((p) => p - 1)}>Prev</button>
                                <button type="button" className="btn ghost" disabled={rxPage * 10 >= rxTotal} onClick={() => setRxPage((p) => p + 1)}>Next</button>
                            </div>
                        </div>

                        {selectedRx && (
                            <div className="pharmacy-grid-2" style={{ marginTop: '1.5rem', paddingTop: '1.5rem', borderTop: '1px solid var(--border-strong)' }}>
                                <div>
                                    <h3>Document &amp; AI Screening — Rx #{selectedRx.id}</h3>
                                    <SecurePrescriptionPreview
                                        prescriptionId={selectedRx.id}
                                        mimeType={selectedRx.file_mime_type}
                                        fileName={selectedRx.file_name}
                                        fetchBlob={PharmacistApi.fetchPrescriptionFileBlob}
                                    />
                                    <div className="rx-disclaimer">
                                        <strong>OCR Extracted Summary:</strong>
                                        <div>Patient: {selectedRx.ai_extracted_data?.patientName || 'N/A'} | Doctor: {selectedRx.ai_extracted_data?.doctorName || 'N/A'} | Reg: {selectedRx.ai_extracted_data?.doctorRegNo || 'N/A'}</div>
                                        <div>Hospital: {selectedRx.ai_extracted_data?.hospitalName || 'N/A'} | Date: {selectedRx.ai_extracted_data?.prescriptionDate || 'N/A'} | Signature: {selectedRx.ai_extracted_data?.signatureDetected ? 'Detected' : 'Not detected'}</div>
                                    </div>
                                    {(selectedRx.ai_suspicious_flags || []).length > 0 && (
                                        <div className="rx-flag-list">
                                            {selectedRx.ai_suspicious_flags.map((f, idx) => (
                                                <div key={idx} className={`rx-flag-item ${f.severity === 'high' ? 'high' : ''}`}>
                                                    <strong>[{f.code}]</strong> {f.message}
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                <form onSubmit={handleVerifySubmit} style={{ display: 'grid', gap: '0.85rem', alignContent: 'start' }}>
                                    <h3>Pharmacist Verification Decision</h3>
                                    <select
                                        value={decision}
                                        onChange={(e) => setDecision(e.target.value)}
                                        style={{ padding: '0.6rem', borderRadius: '10px', border: '1px solid var(--border-subtle)', background: 'var(--glass-bg-nested)', color: 'var(--text-primary)' }}
                                    >
                                        <option value="approve">Approve Prescription &amp; Authorize Medicines</option>
                                        <option value="request_clearer">Request Clearer Prescription</option>
                                        <option value="reject">Reject Prescription</option>
                                        <option value="expired">Mark as Expired</option>
                                    </select>

                                    {decision === 'approve' && (
                                        <div style={{ display: 'grid', gap: '0.65rem' }}>
                                            <strong>Approve Medicines Written on Prescription</strong>
                                            {approvedItems.map((item, idx) => (
                                                <div key={idx} style={{ padding: '0.75rem', borderRadius: '10px', background: 'var(--glass-bg-nested)', border: '1px solid var(--border-subtle)', display: 'grid', gap: '0.45rem' }}>
                                                    <select
                                                        value={item.medicineId}
                                                        onChange={(e) => {
                                                            const med = catalogMeds.find((m) => String(m.id) === e.target.value);
                                                            setApprovedItems((prev) =>
                                                                prev.map((row, i) =>
                                                                    i === idx
                                                                        ? { ...row, medicineId: e.target.value, prescribedName: med ? med.name : row.prescribedName }
                                                                        : row
                                                                )
                                                            );
                                                        }}
                                                        style={{ padding: '0.5rem', borderRadius: '8px', border: '1px solid var(--border-subtle)', background: 'var(--glass-bg-elevated)', color: 'var(--text-primary)' }}
                                                    >
                                                        <option value="">+ Custom Medicine (Written on Prescription)</option>
                                                        {catalogMeds.map((m) => (
                                                            <option key={m.id} value={m.id}>
                                                                {m.name} ({m.strength}) — ₹{m.price} [Stock: {m.stock_quantity}]
                                                            </option>
                                                        ))}
                                                    </select>
                                                    {!item.medicineId && (
                                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 110px', gap: '0.45rem' }}>
                                                            <input
                                                                required
                                                                placeholder="Medicine Name (as written on Rx)"
                                                                value={item.prescribedName}
                                                                onChange={(e) => setApprovedItems((prev) => prev.map((r, i) => (i === idx ? { ...r, prescribedName: e.target.value } : r)))}
                                                                style={{ padding: '0.45rem', borderRadius: '8px', border: '1px solid var(--border-subtle)', background: 'var(--glass-bg-elevated)', color: 'var(--text-primary)' }}
                                                            />
                                                            <input
                                                                type="number"
                                                                min={1}
                                                                step="0.01"
                                                                placeholder="Price (₹)"
                                                                value={item.price ?? 120}
                                                                onChange={(e) => setApprovedItems((prev) => prev.map((r, i) => (i === idx ? { ...r, price: Number(e.target.value) } : r)))}
                                                                style={{ padding: '0.45rem', borderRadius: '8px', border: '1px solid var(--border-subtle)', background: 'var(--glass-bg-elevated)', color: 'var(--text-primary)' }}
                                                            />
                                                        </div>
                                                    )}
                                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 90px', gap: '0.45rem' }}>
                                                        <input placeholder="Dosage (e.g. 1 tab)" value={item.dosage} onChange={(e) => setApprovedItems((prev) => prev.map((r, i) => (i === idx ? { ...r, dosage: e.target.value } : r)))} style={{ padding: '0.45rem', borderRadius: '8px', border: '1px solid var(--border-subtle)', background: 'var(--glass-bg-elevated)', color: 'var(--text-primary)' }} />
                                                        <input placeholder="Frequency (e.g. 1-0-1)" value={item.frequency} onChange={(e) => setApprovedItems((prev) => prev.map((r, i) => (i === idx ? { ...r, frequency: e.target.value } : r)))} style={{ padding: '0.45rem', borderRadius: '8px', border: '1px solid var(--border-subtle)', background: 'var(--glass-bg-elevated)', color: 'var(--text-primary)' }} />
                                                        <input type="number" min={1} placeholder="Qty" value={item.approvedQuantity} onChange={(e) => setApprovedItems((prev) => prev.map((r, i) => (i === idx ? { ...r, approvedQuantity: Number(e.target.value) } : r)))} style={{ padding: '0.45rem', borderRadius: '8px', border: '1px solid var(--border-subtle)', background: 'var(--glass-bg-elevated)', color: 'var(--text-primary)' }} />
                                                    </div>
                                                </div>
                                            ))}
                                            <button
                                                type="button"
                                                className="btn ghost"
                                                onClick={() => setApprovedItems((prev) => [...prev, { medicineId: '', prescribedName: '', strength: '', dosage: '', frequency: '', duration: '', approvedQuantity: 1, allowGenericEquivalent: false }])}
                                            >
                                                + Add Another Approved Medicine
                                            </button>
                                        </div>
                                    )}

                                    {decision === 'reject' && (
                                        <textarea
                                            required
                                            rows={3}
                                            placeholder="Internal rejection reason (patient sees standard non-accusatory message)..."
                                            value={rejectionReason}
                                            onChange={(e) => setRejectionReason(e.target.value)}
                                            style={{ padding: '0.6rem', borderRadius: '10px', border: '1px solid var(--border-subtle)', background: 'var(--glass-bg-nested)', color: 'var(--text-primary)' }}
                                        />
                                    )}

                                    <textarea
                                        rows={2}
                                        placeholder="Pharmacist verification notes..."
                                        value={verificationNotes}
                                        onChange={(e) => setVerificationNotes(e.target.value)}
                                        style={{ padding: '0.6rem', borderRadius: '10px', border: '1px solid var(--border-subtle)', background: 'var(--glass-bg-nested)', color: 'var(--text-primary)' }}
                                    />

                                    <div style={{ display: 'flex', gap: '0.6rem' }}>
                                        <button type="submit" className="btn primary" disabled={submittingVerify}>
                                            {submittingVerify ? 'Saving...' : 'Record Verification'}
                                        </button>
                                        <button type="button" className="btn ghost" onClick={() => setSelectedRx(null)}>Cancel</button>
                                    </div>
                                </form>
                            </div>
                        )}
                    </div>
                )}

                {/* TAB 2: INVENTORY MANAGEMENT */}
                {activeTab === 'inventory' && (
                    <div className="pharmacy-card">
                        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem', marginBottom: '1rem' }}>
                            <h2>Medicine &amp; Healthcare Essentials Inventory</h2>
                            <input
                                type="search"
                                placeholder="Search inventory..."
                                value={invSearch}
                                onChange={(e) => setInvSearch(e.target.value)}
                                style={{ padding: '0.55rem 0.85rem', borderRadius: '10px', border: '1px solid var(--border-subtle)', background: 'var(--glass-bg-nested)', color: 'var(--text-primary)' }}
                            />
                        </div>

                        <form onSubmit={handleCreateInventoryItem} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.6rem', marginBottom: '1.25rem' }}>
                            <input required placeholder="Product Name" value={newItem.name} onChange={(e) => setNewItem({ ...newItem, name: e.target.value })} style={{ padding: '0.5rem', borderRadius: '8px', border: '1px solid var(--border-subtle)', background: 'var(--glass-bg-nested)', color: 'var(--text-primary)' }} />
                            <select value={newItem.category} onChange={(e) => setNewItem({ ...newItem, category: e.target.value })} style={{ padding: '0.5rem', borderRadius: '8px', border: '1px solid var(--border-subtle)', background: 'var(--glass-bg-nested)', color: 'var(--text-primary)' }}>
                                <option value="prescription_medicine">Prescription Medicine (Rx)</option>
                                <option value="healthcare_essential">Healthcare Essential (OTC)</option>
                            </select>
                            <input placeholder="Strength / Size" value={newItem.strength} onChange={(e) => setNewItem({ ...newItem, strength: e.target.value })} style={{ padding: '0.5rem', borderRadius: '8px', border: '1px solid var(--border-subtle)', background: 'var(--glass-bg-nested)', color: 'var(--text-primary)' }} />
                            <input required type="number" step="0.01" placeholder="Price (₹)" value={newItem.price} onChange={(e) => setNewItem({ ...newItem, price: e.target.value })} style={{ padding: '0.5rem', borderRadius: '8px', border: '1px solid var(--border-subtle)', background: 'var(--glass-bg-nested)', color: 'var(--text-primary)' }} />
                            <input required type="number" placeholder="Initial Stock" value={newItem.stock_quantity} onChange={(e) => setNewItem({ ...newItem, stock_quantity: Number(e.target.value) })} style={{ padding: '0.5rem', borderRadius: '8px', border: '1px solid var(--border-subtle)', background: 'var(--glass-bg-nested)', color: 'var(--text-primary)' }} />
                            <button type="submit" className="btn primary">Add Item</button>
                        </form>

                        <div className="pharmacy-table-wrap">
                            <table className="pharmacy-table">
                                <thead>
                                    <tr>
                                        <th>Name</th>
                                        <th>Category</th>
                                        <th>Price</th>
                                        <th>Stock</th>
                                        <th>Quick Stock</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {inventory.map((item) => (
                                        <tr key={item.id}>
                                            <td>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                                                    <img
                                                        src={getMedicineImageUrl(item)}
                                                        alt={item.name}
                                                        style={{ width: '40px', height: '32px', objectFit: 'contain', borderRadius: '6px' }}
                                                    />
                                                    <div>
                                                        <strong>{item.name}</strong> <span style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>{item.strength}</span>
                                                    </div>
                                                </div>
                                            </td>
                                            <td><RxStatusBadge status={item.requires_prescription ? 'Rx Required' : 'OTC Essential'} /></td>
                                            <td>₹{Number(item.price).toFixed(2)}</td>
                                            <td><strong>{item.stock_quantity}</strong></td>
                                            <td style={{ display: 'flex', gap: '0.4rem' }}>
                                                <button type="button" className="btn ghost" onClick={() => handleAdjustStock(item, 10)}>+10</button>
                                                <button type="button" className="btn ghost" onClick={() => handleAdjustStock(item, -5)}>-5</button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {/* TAB 3: ORDERS & DELIVERY */}
                {activeTab === 'orders' && (
                    <div className="pharmacy-card">
                        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
                            <input
                                type="search"
                                placeholder="Search order # or patient..."
                                value={orderSearch}
                                onChange={(e) => setOrderSearch(e.target.value)}
                                style={{ padding: '0.55rem 0.85rem', borderRadius: '10px', border: '1px solid var(--border-subtle)', background: 'var(--glass-bg-nested)', color: 'var(--text-primary)' }}
                            />
                            <select value={orderStatusFilter} onChange={(e) => setOrderStatusFilter(e.target.value)} style={{ padding: '0.55rem 0.85rem', borderRadius: '10px', border: '1px solid var(--border-subtle)', background: 'var(--glass-bg-nested)', color: 'var(--text-primary)' }}>
                                <option value="">All Order Statuses</option>
                                {[...DELIVERY_STEPS, 'Cancelled'].map((s) => (
                                    <option key={s} value={s}>{s}</option>
                                ))}
                            </select>
                        </div>

                        <div className="pharmacy-table-wrap">
                            <table className="pharmacy-table">
                                <thead>
                                    <tr>
                                        <th>Order #</th>
                                        <th>Patient</th>
                                        <th>Total</th>
                                        <th>Payment</th>
                                        <th>Delivery Status</th>
                                        <th>Update Status</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {orders.map((o) => (
                                        <tr key={o.id}>
                                            <td><strong>{o.order_number}</strong></td>
                                            <td>{o.patient_name}</td>
                                            <td>₹{Number(o.total_amount).toFixed(2)}</td>
                                            <td><RxStatusBadge status={o.payment_status} /></td>
                                            <td><RxStatusBadge status={o.order_status} /></td>
                                            <td>
                                                <select
                                                    value={o.order_status}
                                                    onChange={(e) => handleOrderStatusChange(o.id, e.target.value)}
                                                    style={{ padding: '0.4rem', borderRadius: '8px', border: '1px solid var(--border-subtle)', background: 'var(--glass-bg-nested)', color: 'var(--text-primary)' }}
                                                >
                                                    {[...DELIVERY_STEPS, 'Cancelled'].map((s) => (
                                                        <option key={s} value={s}>{s}</option>
                                                    ))}
                                                </select>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {/* TAB 4: AUDIT LOGS */}
                {activeTab === 'audit' && (
                    <div className="pharmacy-card">
                        <h2>Pharmacy &amp; Verification Audit Trail</h2>
                        <div className="pharmacy-table-wrap" style={{ marginTop: '1rem' }}>
                            <table className="pharmacy-table">
                                <thead>
                                    <tr>
                                        <th>Timestamp</th>
                                        <th>Actor</th>
                                        <th>Action</th>
                                        <th>Entity</th>
                                        <th>Details</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {auditLogs.map((log) => (
                                        <tr key={log.id}>
                                            <td>{new Date(log.created_at).toLocaleString()}</td>
                                            <td>{log.actor_type} ({log.actor_id})</td>
                                            <td><strong>{log.action}</strong></td>
                                            <td>{log.entity_type} #{log.entity_id}</td>
                                            <td style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{JSON.stringify(log.metadata)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}
            </div>
        </main>
    );
}

