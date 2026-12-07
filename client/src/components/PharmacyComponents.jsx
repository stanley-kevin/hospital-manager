import { useState, useEffect } from 'react';

export function getMedicineImageUrl(item) {
    if (item?.image_url) {
        // Upgrade any old SVG paths that now have real JPG photos
        const upgraded = item.image_url
            .replace('/assets/pharmacy/rx-capsule.svg', '/assets/pharmacy/rx-capsule.jpg')
            .replace('/assets/pharmacy/otc-cotton.svg', '/assets/pharmacy/otc-cotton.jpg')
            .replace('/assets/pharmacy/otc-bandage.svg', '/assets/pharmacy/otc-bandage.jpg')
            .replace('/assets/pharmacy/otc-tape.svg', '/assets/pharmacy/otc-tape.jpg')
            .replace('/assets/pharmacy/otc-thermometer.svg', '/assets/pharmacy/otc-thermometer.jpg')
            .replace('/assets/pharmacy/otc-firstaid.svg', '/assets/pharmacy/otc-firstaid.jpg');
        return upgraded;
    }
    const text = `${item?.prescribed_name || ''} ${item?.catalog_name || ''} ${item?.name || ''} ${item?.dosage_form || ''}`.toLowerCase();
    if (text.includes('cotton')) return '/assets/pharmacy/otc-cotton.jpg';
    if (text.includes('gauze')) return '/assets/pharmacy/otc-gauze.svg';
    if (text.includes('bandage')) return '/assets/pharmacy/otc-bandage.jpg';
    if (text.includes('tape')) return '/assets/pharmacy/otc-tape.jpg';
    if (text.includes('first-aid') || text.includes('first aid')) return '/assets/pharmacy/otc-firstaid.jpg';
    if (text.includes('glove')) return '/assets/pharmacy/otc-gloves.svg';
    if (text.includes('thermometer')) return '/assets/pharmacy/otc-thermometer.jpg';
    if (text.includes('antiseptic')) return '/assets/pharmacy/otc-antiseptic.svg';
    if (text.includes('capsule')) return '/assets/pharmacy/rx-capsule.jpg';
    if (item?.category === 'healthcare_essential') return '/assets/pharmacy/otc-firstaid.jpg';
    return '/assets/pharmacy/rx-tablet.svg';
}

export const DELIVERY_STEPS = [
    'Order Placed',
    'Pharmacist Approved',
    'Preparing Order',
    'Dispatched',
    'Out for Delivery',
    'Delivered',
];

export function RxStatusBadge({ status }) {
    let cls = 'info';
    if (status === 'Verified by Pharmacist' || status === 'Delivered' || status === 'paid') cls = 'verified';
    else if (status === 'Rejected' || status === 'Expired' || status === 'Cancelled' || status === 'failed') cls = 'danger';
    else if (status === 'Requires Pharmacist Review' || status === 'Pending Verification' || status === 'pending') cls = 'warning';

    return <span className={`rx-badge ${cls}`}>{status}</span>;
}

export function SecurePrescriptionPreview({ prescriptionId, mimeType, fileName, fetchBlob }) {
    const [objectUrl, setObjectUrl] = useState(null);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let active = true;
        let createdUrl = null;
        setLoading(true);
        setError('');

        fetchBlob(prescriptionId)
            .then((blob) => {
                if (!active) return;
                createdUrl = URL.createObjectURL(blob);
                setObjectUrl(createdUrl);
            })
            .catch((err) => {
                if (!active) return;
                setError(err.message || 'Unable to load preview');
            })
            .finally(() => {
                if (active) setLoading(false);
            });

        return () => {
            active = false;
            if (createdUrl) URL.revokeObjectURL(createdUrl);
        };
    }, [prescriptionId, fetchBlob]);

    if (loading) {
        return <div className="rx-preview-box" style={{ padding: '2rem' }}>Loading secure prescription preview...</div>;
    }
    if (error) {
        return <div className="rx-preview-box" style={{ padding: '2rem', color: 'var(--status-danger-text)' }}>{error}</div>;
    }
    if (!objectUrl) return null;

    if (mimeType === 'application/pdf') {
        return (
            <div className="rx-preview-box">
                <iframe src={objectUrl} title={fileName || 'Prescription PDF'} />
            </div>
        );
    }

    return (
        <div className="rx-preview-box">
            <img src={objectUrl} alt={fileName || 'Uploaded prescription'} />
        </div>
    );
}

export function DeliveryTracker({ orderStatus }) {
    if (orderStatus === 'Cancelled') {
        return (
            <div className="delivery-stepper">
                <div className="delivery-step cancelled">Order Cancelled</div>
            </div>
        );
    }

    const currentIdx = DELIVERY_STEPS.indexOf(orderStatus);

    return (
        <div className="delivery-stepper">
            {DELIVERY_STEPS.map((step, idx) => (
                <div key={step} className={`delivery-step ${idx <= currentIdx ? 'done' : ''}`}>
                    {idx + 1}. {step}
                </div>
            ))}
        </div>
    );
}

