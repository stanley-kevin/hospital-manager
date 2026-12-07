import { useState, useEffect, useCallback } from 'react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import ConfirmDialog from '../components/ConfirmDialog';
import { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import { PatientPharmacyApi } from '../services/pharmacyApi';
import {
    RxStatusBadge,
    SecurePrescriptionPreview,
    DeliveryTracker,
    getMedicineImageUrl,
} from '../components/PharmacyComponents';
import '../styles/pharmacy.css';

export default function Pharmacy() {
    const { user } = useAuth();
    const { showToast } = useToast();

    const [activeTab, setActiveTab] = useState('upload');

    // Step 1 & 2: Upload & Prescriptions
    const [selectedFile, setSelectedFile] = useState(null);
    const [localPreviewUrl, setLocalPreviewUrl] = useState(null);
    const [patientNotes, setPatientNotes] = useState('');
    const [uploading, setUploading] = useState(false);
    const [prescriptions, setPrescriptions] = useState([]);
    const [previewRxId, setPreviewRxId] = useState(null);

    // Step 4: Approved Rx Medicines
    const [selectedVerifiedRxId, setSelectedVerifiedRxId] = useState('');
    const [approvedMedicines, setApprovedMedicines] = useState([]);
    const [loadingApproved, setLoadingApproved] = useState(false);

    // Step 5: Healthcare Essentials
    const [essentials, setEssentials] = useState([]);
    const [essentialsSearch, setEssentialsSearch] = useState('');
    const [loadingEssentials, setLoadingEssentials] = useState(false);

    // Step 6 & 7: Cart, Address, Payment & Orders
    const [cart, setCart] = useState([]);
    const [addresses, setAddresses] = useState([]);
    const [addressForm, setAddressForm] = useState({
        label: 'Home',
        recipientName: user?.name || '',
        phone: user?.phone || '',
        email: user?.email || '',
        addressLine1: '',
        addressLine2: '',
        city: '',
        state: '',
        pincode: '',
    });
    const [editingAddress, setEditingAddress] = useState(false);
    const [showConfirmOrder, setShowConfirmOrder] = useState(false);
    const [placingOrder, setPlacingOrder] = useState(false);
    const [orders, setOrders] = useState([]);
    const [payingOrderId, setPayingOrderId] = useState(null);

    const loadPrescriptions = useCallback(async () => {
        try {
            const res = await PatientPharmacyApi.getPrescriptions();
            const list = res.prescriptions || [];
            setPrescriptions(list);
            const firstVerified = list.find((p) => p.status === 'Verified by Pharmacist');
            if (firstVerified && !selectedVerifiedRxId) {
                setSelectedVerifiedRxId(String(firstVerified.id));
            }
        } catch (err) {
            showToast(err.message || 'Failed to load prescriptions', 'error');
        }
    }, [selectedVerifiedRxId, showToast]);

    const loadEssentials = useCallback(async (search = '') => {
        setLoadingEssentials(true);
        try {
            const res = await PatientPharmacyApi.getEssentials(search ? { search } : {});
            setEssentials(res.items || []);
        } catch (err) {
            showToast(err.message || 'Failed to load healthcare essentials', 'error');
        } finally {
            setLoadingEssentials(false);
        }
    }, [showToast]);

    const loadAddressesAndOrders = useCallback(async () => {
        try {
            const [addrRes, orderRes] = await Promise.all([
                PatientPharmacyApi.getAddresses(),
                PatientPharmacyApi.getOrders(),
            ]);
            const addrList = addrRes.addresses || [];
            setAddresses(addrList);
            if (addrList.length > 0) {
                const def = addrList[0];
                setAddressForm({
                    id: def.id,
                    label: def.label || 'Home',
                    recipientName: def.recipient_name,
                    phone: def.phone,
                    email: def.email || addrRes.patientProfile?.email || user?.email || '',
                    addressLine1: def.address_line1,
                    addressLine2: def.address_line2 || '',
                    city: def.city,
                    state: def.state,
                    pincode: def.pincode,
                });
            } else {
                setAddressForm((prev) => ({
                    ...prev,
                    recipientName: addrRes.patientProfile?.name || user?.name || '',
                    phone: addrRes.patientProfile?.phone || user?.phone || '',
                    email: addrRes.patientProfile?.email || user?.email || '',
                }));
                setEditingAddress(true);
            }
            setOrders(orderRes.orders || []);
        } catch (err) {
            showToast(err.message || 'Failed to load delivery details', 'error');
        }
    }, [showToast, user]);

    useEffect(() => {
        loadPrescriptions();
        loadEssentials();
        loadAddressesAndOrders();
    }, [loadPrescriptions, loadEssentials, loadAddressesAndOrders]);

    useEffect(() => {
        if (!selectedVerifiedRxId) {
            setApprovedMedicines([]);
            return;
        }
        setLoadingApproved(true);
        PatientPharmacyApi.getApprovedMedicines(selectedVerifiedRxId)
            .then((res) => setApprovedMedicines(res.items || []))
            .catch(() => setApprovedMedicines([]))
            .finally(() => setLoadingApproved(false));
    }, [selectedVerifiedRxId]);

    useEffect(() => {
        return () => {
            if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
        };
    }, [localPreviewUrl]);

    const handleFileChange = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'application/pdf'];
        if (!allowed.includes(file.type)) {
            showToast('Please select a JPG, JPEG, PNG, or PDF file.', 'error');
            return;
        }
        if (file.size > 10 * 1024 * 1024) {
            showToast('File size must be under 10 MB.', 'error');
            return;
        }
        if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
        setSelectedFile(file);
        setLocalPreviewUrl(URL.createObjectURL(file));
    };

    const handleUploadSubmit = async (e) => {
        e.preventDefault();
        if (!selectedFile) {
            showToast('Please select a prescription file first.', 'error');
            return;
        }
        setUploading(true);
        try {
            await PatientPharmacyApi.uploadPrescription(selectedFile, patientNotes);
            showToast('Prescription uploaded and AI-screened. Awaiting pharmacist verification.', 'success');
            setSelectedFile(null);
            setLocalPreviewUrl(null);
            setPatientNotes('');
            await loadPrescriptions();
        } catch (err) {
            showToast(err.message || 'Upload failed', 'error');
        } finally {
            setUploading(false);
        }
    };

    const addToCart = (item, maxQty = item.stock_quantity, rxId = null) => {
        setCart((prev) => {
            const existing = prev.find((c) => c.medicineId === item.medicineId);
            if (existing) {
                const nextQty = Math.min(existing.quantity + 1, maxQty);
                if (nextQty === existing.quantity) {
                    showToast(`Maximum allowed quantity (${maxQty}) reached for ${item.name}`, 'info');
                    return prev;
                }
                return prev.map((c) => (c.medicineId === item.medicineId ? { ...c, quantity: nextQty } : c));
            }
            return [
                ...prev,
                {
                    medicineId: item.medicineId,
                    name: item.name,
                    price: Number(item.price),
                    quantity: 1,
                    maxQty,
                    requiresPrescription: Boolean(item.requiresPrescription),
                    prescriptionId: rxId,
                },
            ];
        });
        showToast(`${item.name} added to cart`, 'success');
    };

    const updateCartQty = (medicineId, delta) => {
        setCart((prev) =>
            prev
                .map((c) => {
                    if (c.medicineId !== medicineId) return c;
                    const next = Math.min(c.quantity + delta, c.maxQty);
                    return { ...c, quantity: next };
                })
                .filter((c) => c.quantity > 0)
        );
    };

    const handleSaveAddress = async (e) => {
        e.preventDefault();
        try {
            const res = addressForm.id
                ? await PatientPharmacyApi.updateAddress(addressForm.id, { ...addressForm, isDefault: true })
                : await PatientPharmacyApi.saveAddress({ ...addressForm, isDefault: true });
            setAddressForm((prev) => ({ ...prev, id: res.address.id }));
            setEditingAddress(false);
            showToast('Delivery address saved.', 'success');
            loadAddressesAndOrders();
        } catch (err) {
            showToast(err.message || 'Failed to save address', 'error');
        }
    };

    const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const deliveryCharge = cart.length === 0 ? 0 : subtotal >= 500 ? 0 : 40;
    const totalAmount = subtotal + deliveryCharge;

    const handlePlaceOrderConfirmed = async () => {
        setShowConfirmOrder(false);
        setPlacingOrder(true);
        try {
            const rxItem = cart.find((c) => c.requiresPrescription);
            const payload = {
                prescriptionId: rxItem ? rxItem.prescriptionId : null,
                items: cart.map((c) => ({ medicineId: c.medicineId, quantity: c.quantity })),
                deliveryAddress: {
                    recipientName: addressForm.recipientName,
                    phone: addressForm.phone,
                    email: addressForm.email,
                    addressLine1: addressForm.addressLine1,
                    addressLine2: addressForm.addressLine2,
                    city: addressForm.city,
                    state: addressForm.state,
                    pincode: addressForm.pincode,
                },
                paymentMethod: 'razorpay',
            };

            const res = await PatientPharmacyApi.createOrder(payload);
            setCart([]);
            showToast(`Order ${res.order.order_number} placed! Complete payment below.`, 'success');
            await loadAddressesAndOrders();
            setActiveTab('orders');
        } catch (err) {
            showToast(err.message || 'Order placement failed', 'error');
        } finally {
            setPlacingOrder(false);
        }
    };

    const handlePayOrder = async (order) => {
        setPayingOrderId(order.id);
        try {
            const initRes = await PatientPharmacyApi.initiatePayment(order.id);
            const { gateway } = initRes;

            if (gateway.mode === 'sandbox') {
                await PatientPharmacyApi.verifyPayment(order.id, {
                    gatewayOrderId: gateway.gatewayOrderId,
                    simulateSandboxSuccess: true,
                });
                showToast(`Payment confirmed for ${order.order_number}!`, 'success');
                await loadAddressesAndOrders();
            } else if (window.Razorpay) {
                const rzp = new window.Razorpay({
                    key: gateway.keyId,
                    amount: gateway.amount,
                    currency: gateway.currency,
                    name: 'Hospital Pharmacy',
                    description: `Order ${order.order_number}`,
                    order_id: gateway.gatewayOrderId,
                    handler: async (response) => {
                        await PatientPharmacyApi.verifyPayment(order.id, {
                            gatewayOrderId: response.razorpay_order_id,
                            gatewayPaymentId: response.razorpay_payment_id,
                            signature: response.razorpay_signature,
                        });
                        showToast(`Payment confirmed for ${order.order_number}!`, 'success');
                        await loadAddressesAndOrders();
                    },
                    prefill: {
                        name: addressForm.recipientName,
                        email: addressForm.email,
                        contact: addressForm.phone,
                    },
                });
                rzp.open();
            } else {
                showToast('Razorpay Checkout script not loaded.', 'error');
            }
        } catch (err) {
            showToast(err.message || 'Payment failed', 'error');
        } finally {
            setPayingOrderId(null);
        }
    };

    const verifiedPrescriptions = prescriptions.filter((p) => p.status === 'Verified by Pharmacist');

    return (
        <>
            <Navbar />
            <main className="pharmacy-page">
                <div className="container">
                    <section className="pharmacy-hero">
                        <div>
                            <span className="hero-eyebrow">Hospital Pharmacy &amp; Diagnostics</span>
                            <h1>AI-Assisted Prescription &amp; Medicine Ordering</h1>
                            <p>
                                Upload prescriptions for AI screening and licensed pharmacist verification, order approved medicines safely, or shop non-prescription Healthcare Essentials.
                            </p>
                        </div>
                        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                            <button
                                type="button"
                                className="btn ghost"
                                onClick={() => setActiveTab('cart')}
                            >
                                Cart &amp; Checkout <span className="cart-pill-count">{cart.reduce((s, i) => s + i.quantity, 0)}</span>
                            </button>
                            <button
                                type="button"
                                className="btn primary"
                                onClick={() => setActiveTab('orders')}
                            >
                                Track Orders ({orders.length})
                            </button>
                        </div>
                    </section>

                    <div className="pharmacy-tabs" role="tablist">
                        <button
                            type="button"
                            className={`pharmacy-tab ${activeTab === 'upload' ? 'active' : ''}`}
                            onClick={() => setActiveTab('upload')}
                        >
                            1. Upload Prescription
                        </button>
                        <button
                            type="button"
                            className={`pharmacy-tab ${activeTab === 'medicines' ? 'active' : ''}`}
                            onClick={() => setActiveTab('medicines')}
                        >
                            2. Approved Medicines (Rx)
                        </button>
                        <button
                            type="button"
                            className={`pharmacy-tab ${activeTab === 'essentials' ? 'active' : ''}`}
                            onClick={() => setActiveTab('essentials')}
                        >
                            3. Healthcare Essentials (OTC)
                        </button>
                        <button
                            type="button"
                            className={`pharmacy-tab ${activeTab === 'cart' ? 'active' : ''}`}
                            onClick={() => setActiveTab('cart')}
                        >
                            4. Checkout &amp; Payment
                        </button>
                        <button
                            type="button"
                            className={`pharmacy-tab ${activeTab === 'orders' ? 'active' : ''}`}
                            onClick={() => setActiveTab('orders')}
                        >
                            5. Order Tracking
                        </button>
                    </div>

                    {/* TAB 1: UPLOAD PRESCRIPTION */}
                    {activeTab === 'upload' && (
                        <div className="pharmacy-grid-2">
                            <div className="pharmacy-card">
                                <h2>Upload Prescription</h2>
                                <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', margin: '0.35rem 0 1rem' }}>
                                    Accepted formats: JPG, JPEG, PNG, PDF (max 10 MB). Stored securely and reviewed by a licensed pharmacist.
                                </p>

                                <form onSubmit={handleUploadSubmit}>
                                    <label className="rx-dropzone" style={{ display: 'block' }}>
                                        <input
                                            type="file"
                                            accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
                                            onChange={handleFileChange}
                                            style={{ display: 'none' }}
                                        />
                                        <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                                            {selectedFile ? selectedFile.name : 'Click to select prescription image or PDF'}
                                        </div>
                                        <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                                            {selectedFile ? `${(selectedFile.size / 1024).toFixed(1)} KB` : 'Ensure doctor name, date, and medicine list are clearly visible'}
                                        </div>
                                    </label>

                                    {localPreviewUrl && (
                                        <div className="rx-preview-box">
                                            {selectedFile?.type === 'application/pdf' ? (
                                                <iframe src={localPreviewUrl} title="Prescription preview" />
                                            ) : (
                                                <img src={localPreviewUrl} alt="Prescription preview" />
                                            )}
                                        </div>
                                    )}

                                    <div style={{ marginTop: '1rem' }}>
                                        <label style={{ display: 'block', fontSize: '0.88rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                                            Prescription Notes (Optional)
                                        </label>
                                        <textarea
                                            rows={3}
                                            value={patientNotes}
                                            onChange={(e) => setPatientNotes(e.target.value)}
                                            placeholder="Add any clarifying notes for the pharmacist (e.g., partial refill, allergies)..."
                                            style={{ width: '100%', padding: '0.65rem', borderRadius: '10px', border: '1px solid var(--border-subtle)', background: 'var(--glass-bg-nested)', color: 'var(--text-primary)' }}
                                        />
                                    </div>

                                    <div className="rx-disclaimer">
                                        <strong>Clinical Notice:</strong> Automated AI screening assists with text extraction and quality checks, but is <strong>not</strong> definitive proof of authenticity. Prescription medicines require approval from a licensed pharmacist.
                                    </div>

                                    <button
                                        type="submit"
                                        className="btn primary"
                                        disabled={uploading || !selectedFile}
                                        style={{ marginTop: '1rem', width: '100%' }}
                                    >
                                        {uploading ? 'Uploading & Running AI Screening...' : 'Submit Prescription for Verification'}
                                    </button>
                                </form>
                            </div>

                            <div className="pharmacy-card">
                                <h2>My Prescriptions ({prescriptions.length})</h2>
                                {prescriptions.length === 0 ? (
                                    <p style={{ color: 'var(--text-secondary)', marginTop: '1rem' }}>
                                        You have not uploaded any prescriptions yet.
                                    </p>
                                ) : (
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1rem' }}>
                                        {prescriptions.map((rx) => (
                                            <div
                                                key={rx.id}
                                                style={{
                                                    padding: '1rem',
                                                    borderRadius: '12px',
                                                    background: 'var(--glass-bg-nested)',
                                                    border: '1px solid var(--border-subtle)',
                                                }}
                                            >
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                                                    <strong>Prescription #{rx.id} — {rx.file_name}</strong>
                                                    <RxStatusBadge status={rx.status} />
                                                </div>

                                                <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: '0.35rem' }}>
                                                    Uploaded: {new Date(rx.created_at).toLocaleString()}
                                                    {rx.pharmacist_name && ` • Reviewed by ${rx.pharmacist_name} (Lic: ${rx.pharmacist_license})`}
                                                </div>

                                                {rx.patient_message && (
                                                    <div className="rx-flag-item high" style={{ marginTop: '0.6rem' }}>
                                                        <div>{rx.patient_message}</div>
                                                        {rx.status === 'Rejected' && (
                                                            <div style={{ marginTop: '0.45rem', fontSize: '0.82rem' }}>
                                                                Prescription medicines cannot be ordered with this upload. You may still order common non-prescription Healthcare Essentials.
                                                            </div>
                                                        )}
                                                    </div>
                                                )}

                                                {(rx.status === 'Pending Verification' || rx.status === 'AI Screening Completed' || rx.status === 'Requires Pharmacist Review') && (
                                                    <div className="rx-disclaimer" style={{ marginTop: '0.6rem' }}>
                                                        <div>
                                                            <strong>Pending Pharmacist Verification:</strong> Once a licensed pharmacist verifies this prescription, each prescribed medicine will appear here with an <strong>Add to Cart</strong> button.
                                                        </div>
                                                        {Array.isArray(rx.ai_extracted_data?.medicines) && rx.ai_extracted_data.medicines.length > 0 && (
                                                            <div style={{ marginTop: '0.4rem', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                                                                Detected by AI OCR (awaiting pharmacist approval): {rx.ai_extracted_data.medicines.map((m) => `${m.name} ${m.dosage || ''}`).join(', ')}
                                                            </div>
                                                        )}
                                                    </div>
                                                )}

                                                {rx.status === 'Verified by Pharmacist' && Array.isArray(rx.approved_items) && rx.approved_items.length > 0 && (
                                                    <div style={{ marginTop: '0.75rem', display: 'grid', gap: '0.55rem' }}>
                                                        <strong style={{ fontSize: '0.88rem' }}>Prescribed Medicines (Verified — Order Separately):</strong>
                                                        {rx.approved_items.map((item) => (
                                                            <div
                                                                key={item.id}
                                                                style={{
                                                                    display: 'flex',
                                                                    justifyContent: 'space-between',
                                                                    alignItems: 'center',
                                                                    gap: '0.75rem',
                                                                    flexWrap: 'wrap',
                                                                    padding: '0.65rem 0.85rem',
                                                                    borderRadius: '10px',
                                                                    background: 'var(--glass-bg-elevated)',
                                                                    border: '1px solid var(--border-subtle)',
                                                                }}
                                                            >
                                                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                                                    <img
                                                                        src={getMedicineImageUrl(item)}
                                                                        alt={item.prescribed_name || item.catalog_name}
                                                                        style={{ width: '52px', height: '42px', objectFit: 'contain', borderRadius: '8px', background: 'var(--glass-bg-nested)', padding: '3px' }}
                                                                    />
                                                                    <div>
                                                                        <strong>{item.prescribed_name || item.catalog_name}</strong>{' '}
                                                                        <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                                                                            ({item.catalog_strength || item.strength || 'Standard'})
                                                                        </span>
                                                                        <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                                                                            {item.dosage || 'As directed'} {item.frequency ? `• ${item.frequency}` : ''} • Approved Qty: {item.approved_quantity} • ₹{Number(item.price).toFixed(2)}
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                                <button
                                                                    type="button"
                                                                    className="btn primary"
                                                                    disabled={item.stock_quantity <= 0}
                                                                    onClick={() =>
                                                                        addToCart(
                                                                            {
                                                                                medicineId: item.medicine_id,
                                                                                name: item.prescribed_name || item.catalog_name,
                                                                                price: item.price,
                                                                                stock_quantity: item.stock_quantity,
                                                                                requiresPrescription: true,
                                                                            },
                                                                            Math.min(item.approved_quantity, item.stock_quantity),
                                                                            rx.id
                                                                        )
                                                                    }
                                                                >
                                                                    {item.stock_quantity > 0 ? 'Add to Cart' : 'Out of Stock'}
                                                                </button>
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}

                                                <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.75rem', flexWrap: 'wrap' }}>
                                                    <button
                                                        type="button"
                                                        className="btn ghost"
                                                        onClick={() => setPreviewRxId(previewRxId === rx.id ? null : rx.id)}
                                                    >
                                                        {previewRxId === rx.id ? 'Hide Document' : 'Preview Document'}
                                                    </button>
                                                    {rx.status === 'Verified by Pharmacist' && (
                                                        <button
                                                            type="button"
                                                            className="btn primary"
                                                            onClick={() => {
                                                                setSelectedVerifiedRxId(String(rx.id));
                                                                setActiveTab('medicines');
                                                            }}
                                                        >
                                                            Order Approved Medicines
                                                        </button>
                                                    )}
                                                    {(rx.status === 'Rejected' || rx.status === 'Expired') && (
                                                        <button
                                                            type="button"
                                                            className="btn primary"
                                                            onClick={() => setActiveTab('essentials')}
                                                        >
                                                            Order Common Healthcare Essentials
                                                        </button>
                                                    )}
                                                </div>

                                                {previewRxId === rx.id && (
                                                    <SecurePrescriptionPreview
                                                        prescriptionId={rx.id}
                                                        mimeType={rx.file_mime_type}
                                                        fileName={rx.file_name}
                                                        fetchBlob={PatientPharmacyApi.fetchPrescriptionFileBlob}
                                                    />
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* TAB 2: APPROVED MEDICINES (RX) */}
                    {activeTab === 'medicines' && (
                        <div className="pharmacy-card">
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1rem' }}>
                                <div>
                                    <h2>Order Pharmacist-Approved Medicines</h2>
                                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                                        Only medicines explicitly approved by a licensed pharmacist on your verified prescription can be ordered. Unauthorized substitutions are blocked.
                                    </p>
                                </div>
                                <select
                                    value={selectedVerifiedRxId}
                                    onChange={(e) => setSelectedVerifiedRxId(e.target.value)}
                                    style={{ padding: '0.55rem 0.9rem', borderRadius: '10px', border: '1px solid var(--border-subtle)', background: 'var(--glass-bg-elevated)', color: 'var(--text-primary)' }}
                                >
                                    <option value="">Select Verified Prescription</option>
                                    {verifiedPrescriptions.map((rx) => (
                                        <option key={rx.id} value={rx.id}>
                                            Rx #{rx.id} — {rx.file_name}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {verifiedPrescriptions.length === 0 ? (
                                <div className="rx-disclaimer">
                                    <div>
                                        You do not have a pharmacist-verified prescription yet. Prescription medicines can only be ordered after a licensed pharmacist verifies your prescription.
                                    </div>
                                    <button
                                        type="button"
                                        className="btn primary"
                                        style={{ marginTop: '0.75rem' }}
                                        onClick={() => setActiveTab('essentials')}
                                    >
                                        Browse Common Healthcare Essentials (No Rx Needed)
                                    </button>
                                </div>
                            ) : loadingApproved ? (
                                <p>Loading approved medicines...</p>
                            ) : approvedMedicines.length === 0 ? (
                                <p style={{ color: 'var(--text-secondary)' }}>No approved items found for this prescription.</p>
                            ) : (
                                <div className="pharmacy-grid-3">
                                    {approvedMedicines.map((item) => (
                                        <div key={item.id} className="pharmacy-card" style={{ background: 'var(--glass-bg-nested)' }}>
                                            <img
                                                src={getMedicineImageUrl(item)}
                                                alt={item.prescribed_name || item.catalog_name}
                                                style={{ width: '100%', height: '120px', objectFit: 'contain', borderRadius: '10px', marginBottom: '0.75rem' }}
                                            />
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                                                <strong>{item.prescribed_name || item.catalog_name}</strong>
                                                <RxStatusBadge status={item.stock_quantity > 0 ? 'In Stock' : 'Out of Stock'} />
                                            </div>
                                            <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginTop: '0.4rem' }}>
                                                <div>Strength: {item.catalog_strength || item.strength || 'Standard'}</div>
                                                <div>Dosage: {item.dosage || 'As directed'} • {item.frequency || ''}</div>
                                                <div>Duration: {item.duration || 'As prescribed'}</div>
                                                <div>Approved Qty: <strong>{item.approved_quantity}</strong> (Stock: {item.stock_quantity})</div>
                                            </div>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.9rem' }}>
                                                <strong style={{ fontSize: '1.05rem', color: 'var(--champagne)' }}>₹{Number(item.price).toFixed(2)}</strong>
                                                <button
                                                    type="button"
                                                    className="btn primary"
                                                    disabled={item.stock_quantity <= 0}
                                                    onClick={() =>
                                                        addToCart(
                                                            {
                                                                medicineId: item.medicine_id,
                                                                name: item.catalog_name,
                                                                price: item.price,
                                                                stock_quantity: item.stock_quantity,
                                                                requiresPrescription: true,
                                                            },
                                                            Math.min(item.approved_quantity, item.stock_quantity),
                                                            Number(selectedVerifiedRxId)
                                                        )
                                                    }
                                                >
                                                    Add to Cart
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {/* TAB 3: HEALTHCARE ESSENTIALS (OTC) */}
                    {activeTab === 'essentials' && (
                        <div className="pharmacy-card">
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.25rem' }}>
                                <div>
                                    <h2>Healthcare Essentials (No Prescription Required)</h2>
                                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                                        Permitted non-prescription first-aid, wound care, and protective medical supplies.
                                    </p>
                                </div>
                                <div style={{ display: 'flex', gap: '0.5rem' }}>
                                    <input
                                        type="search"
                                        placeholder="Search cotton, gauze, thermometer..."
                                        value={essentialsSearch}
                                        onChange={(e) => {
                                            setEssentialsSearch(e.target.value);
                                            loadEssentials(e.target.value);
                                        }}
                                        style={{ padding: '0.55rem 0.9rem', borderRadius: '10px', border: '1px solid var(--border-subtle)', background: 'var(--glass-bg-elevated)', color: 'var(--text-primary)', minWidth: '240px' }}
                                    />
                                </div>
                            </div>

                            {loadingEssentials ? (
                                <p>Loading healthcare essentials...</p>
                            ) : (
                                <div className="pharmacy-grid-3">
                                    {essentials.map((item) => (
                                        <div key={item.id} className="pharmacy-card" style={{ background: 'var(--glass-bg-nested)' }}>
                                            <img
                                                src={getMedicineImageUrl(item)}
                                                alt={item.name}
                                                style={{ width: '100%', height: '120px', objectFit: 'contain', borderRadius: '10px', marginBottom: '0.75rem' }}
                                            />
                                            <span className="rx-badge info" style={{ marginBottom: '0.45rem' }}>{item.sub_category || 'Healthcare Essential'}</span>
                                            <h3 style={{ fontSize: '1rem', margin: '0.25rem 0' }}>{item.name}</h3>
                                            <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', minHeight: '2.5rem' }}>{item.description}</p>
                                            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '0.3rem' }}>
                                                {item.manufacturer} • Stock: {item.stock_quantity}
                                            </div>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.9rem' }}>
                                                <strong style={{ fontSize: '1.05rem', color: 'var(--champagne)' }}>₹{Number(item.price).toFixed(2)}</strong>
                                                <button
                                                    type="button"
                                                    className="btn primary"
                                                    disabled={item.stock_quantity <= 0}
                                                    onClick={() =>
                                                        addToCart(
                                                            {
                                                                medicineId: item.id,
                                                                name: item.name,
                                                                price: item.price,
                                                                stock_quantity: item.stock_quantity,
                                                                requiresPrescription: false,
                                                            },
                                                            item.stock_quantity,
                                                            null
                                                        )
                                                    }
                                                >
                                                    {item.stock_quantity > 0 ? 'Add to Cart' : 'Out of Stock'}
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {/* TAB 4: CHECKOUT & DELIVERY DETAILS */}
                    {activeTab === 'cart' && (
                        <div className="pharmacy-grid-2">
                            <div className="pharmacy-card">
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <h2>Patient &amp; Delivery Details</h2>
                                    <button type="button" className="btn ghost" onClick={() => setEditingAddress((v) => !v)}>
                                        {editingAddress ? 'Done' : 'Add / Edit Address'}
                                    </button>
                                </div>

                                {!editingAddress && addressForm.addressLine1 ? (
                                    <div style={{ marginTop: '1rem', padding: '1rem', borderRadius: '12px', background: 'var(--glass-bg-nested)', border: '1px solid var(--border-subtle)' }}>
                                        <div><strong>{addressForm.recipientName}</strong> ({addressForm.label})</div>
                                        <div style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginTop: '0.25rem' }}>
                                            Phone: {addressForm.phone} • Email: {addressForm.email}
                                        </div>
                                        <div style={{ marginTop: '0.4rem' }}>
                                            {addressForm.addressLine1}{addressForm.addressLine2 ? `, ${addressForm.addressLine2}` : ''}, {addressForm.city}, {addressForm.state} - {addressForm.pincode}
                                        </div>
                                    </div>
                                ) : (
                                    <form onSubmit={handleSaveAddress} style={{ display: 'grid', gap: '0.75rem', marginTop: '1rem' }}>
                                        <input required placeholder="Patient / Recipient Name" value={addressForm.recipientName} onChange={(e) => setAddressForm({ ...addressForm, recipientName: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid var(--border-subtle)', background: 'var(--glass-bg-nested)', color: 'var(--text-primary)' }} />
                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.65rem' }}>
                                            <input required placeholder="Phone Number" value={addressForm.phone} onChange={(e) => setAddressForm({ ...addressForm, phone: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid var(--border-subtle)', background: 'var(--glass-bg-nested)', color: 'var(--text-primary)' }} />
                                            <input required type="email" placeholder="Email Address" value={addressForm.email} onChange={(e) => setAddressForm({ ...addressForm, email: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid var(--border-subtle)', background: 'var(--glass-bg-nested)', color: 'var(--text-primary)' }} />
                                        </div>
                                        <input required placeholder="Address Line 1 (House/Flat, Street)" value={addressForm.addressLine1} onChange={(e) => setAddressForm({ ...addressForm, addressLine1: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid var(--border-subtle)', background: 'var(--glass-bg-nested)', color: 'var(--text-primary)' }} />
                                        <input placeholder="Address Line 2 (Landmark)" value={addressForm.addressLine2} onChange={(e) => setAddressForm({ ...addressForm, addressLine2: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid var(--border-subtle)', background: 'var(--glass-bg-nested)', color: 'var(--text-primary)' }} />
                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.65rem' }}>
                                            <input required placeholder="City" value={addressForm.city} onChange={(e) => setAddressForm({ ...addressForm, city: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid var(--border-subtle)', background: 'var(--glass-bg-nested)', color: 'var(--text-primary)' }} />
                                            <input required placeholder="State" value={addressForm.state} onChange={(e) => setAddressForm({ ...addressForm, state: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid var(--border-subtle)', background: 'var(--glass-bg-nested)', color: 'var(--text-primary)' }} />
                                            <input required placeholder="Pincode" value={addressForm.pincode} onChange={(e) => setAddressForm({ ...addressForm, pincode: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid var(--border-subtle)', background: 'var(--glass-bg-nested)', color: 'var(--text-primary)' }} />
                                        </div>
                                        <button type="submit" className="btn primary">Save Delivery Address</button>
                                    </form>
                                )}
                            </div>

                            <div className="pharmacy-card">
                                <h2>Order Summary</h2>
                                {cart.length === 0 ? (
                                    <p style={{ color: 'var(--text-secondary)', marginTop: '1rem' }}>Your cart is empty.</p>
                                ) : (
                                    <>
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', marginTop: '1rem' }}>
                                            {cart.map((item) => (
                                                <div key={item.medicineId} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.6rem', borderRadius: '10px', background: 'var(--glass-bg-nested)' }}>
                                                    <div>
                                                        <strong>{item.name}</strong>
                                                        <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                                                            ₹{item.price.toFixed(2)} each {item.requiresPrescription ? '• Rx Verified' : '• OTC Essential'}
                                                        </div>
                                                    </div>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                        <button type="button" className="btn ghost" onClick={() => updateCartQty(item.medicineId, -1)}>-</button>
                                                        <span>{item.quantity}</span>
                                                        <button type="button" className="btn ghost" onClick={() => updateCartQty(item.medicineId, 1)}>+</button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>

                                        <div style={{ marginTop: '1.25rem', borderTop: '1px solid var(--border-subtle)', paddingTop: '1rem', display: 'grid', gap: '0.4rem' }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                                <span>Medicine Subtotal</span>
                                                <span>₹{subtotal.toFixed(2)}</span>
                                            </div>
                                            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                                <span>Delivery Charge {subtotal >= 500 ? '(Free above ₹500)' : ''}</span>
                                                <span>₹{deliveryCharge.toFixed(2)}</span>
                                            </div>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '1.1rem', fontWeight: 700, marginTop: '0.35rem' }}>
                                                <span>Total Amount</span>
                                                <span style={{ color: 'var(--champagne)' }}>₹{totalAmount.toFixed(2)}</span>
                                            </div>
                                        </div>

                                        <button
                                            type="button"
                                            className="btn primary"
                                            style={{ width: '100%', marginTop: '1rem' }}
                                            disabled={placingOrder || !addressForm.addressLine1}
                                            onClick={() => setShowConfirmOrder(true)}
                                        >
                                            {placingOrder ? 'Placing Order...' : 'Review & Place Order'}
                                        </button>
                                    </>
                                )}
                            </div>
                        </div>
                    )}

                    {/* TAB 5: ORDERS & DELIVERY TRACKING */}
                    {activeTab === 'orders' && (
                        <div className="pharmacy-card">
                            <h2>My Pharmacy Orders &amp; Delivery Tracking</h2>
                            {orders.length === 0 ? (
                                <p style={{ color: 'var(--text-secondary)', marginTop: '1rem' }}>No pharmacy orders yet.</p>
                            ) : (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', marginTop: '1rem' }}>
                                    {orders.map((order) => (
                                        <div key={order.id} style={{ padding: '1.15rem', borderRadius: '14px', background: 'var(--glass-bg-nested)', border: '1px solid var(--border-subtle)' }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                                                <div>
                                                    <strong>Order {order.order_number}</strong>
                                                    <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                                                        Placed on {new Date(order.created_at).toLocaleString()} • Total: ₹{Number(order.total_amount).toFixed(2)}
                                                    </div>
                                                </div>
                                                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                                                    <RxStatusBadge status={order.payment_status} />
                                                    <RxStatusBadge status={order.order_status} />
                                                </div>
                                            </div>

                                            <DeliveryTracker orderStatus={order.order_status} />

                                            <div style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                                                Items: {(order.items || []).map((i) => `${i.item_name} × ${i.quantity}`).join(', ')}
                                            </div>

                                            {order.payment_status === 'pending' && order.order_status !== 'Cancelled' && (
                                                <button
                                                    type="button"
                                                    className="btn primary"
                                                    style={{ marginTop: '0.75rem' }}
                                                    disabled={payingOrderId === order.id}
                                                    onClick={() => handlePayOrder(order)}
                                                >
                                                    {payingOrderId === order.id ? 'Processing Payment...' : `Pay Securely (₹${Number(order.total_amount).toFixed(2)})`}
                                                </button>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </main>

            <ConfirmDialog
                isOpen={showConfirmOrder}
                title="Confirm Pharmacy Order"
                message={`Deliver to ${addressForm.recipientName} (${addressForm.addressLine1}, ${addressForm.city} - ${addressForm.pincode}). Total payable: ₹${totalAmount.toFixed(2)}. Proceed to place order?`}
                confirmLabel="Confirm & Place Order"
                variant="primary"
                onConfirm={handlePlaceOrderConfirmed}
                onCancel={() => setShowConfirmOrder(false)}
            />

            <Footer />
        </>
    );
}

