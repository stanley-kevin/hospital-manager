import { auth } from './firebase';

const API_BASE =
    import.meta.env.VITE_API_URL ||
    import.meta.env.VITE_API_BASE ||
    'https://hospital-appointment-system-backend-rzhl.onrender.com/api';

async function getPatientToken() {
    const user = auth.currentUser;
    if (!user) return null;
    return user.getIdToken();
}

async function patientFetch(path, options = {}) {
    const token = await getPatientToken();
    const isFormData = options.body instanceof FormData;
    const headers = {
        ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {}),
    };
    const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Request failed');
    return data;
}

function getPharmacistToken() {
    return localStorage.getItem('pharmacistToken');
}

async function pharmacistFetch(path, options = {}) {
    const token = getPharmacistToken();
    const headers = {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {}),
    };
    const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
    const data = await res.json();
    if (!res.ok) {
        if (res.status === 401 && path !== '/pharmacy/pharmacist/login') {
            localStorage.removeItem('pharmacistToken');
            localStorage.removeItem('pharmacistUser');
            window.location.href = '/pharmacist-login';
        }
        throw new Error(data.message || 'Request failed');
    }
    return data;
}

async function manageFetch(path, options = {}) {
    const token = getPharmacistToken() || localStorage.getItem('adminToken');
    const headers = {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {}),
    };
    const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Request failed');
    return data;
}

export const PatientPharmacyApi = {
    uploadPrescription: (file, patientNotes = '') => {
        const formData = new FormData();
        formData.append('prescription', file);
        if (patientNotes) formData.append('patientNotes', patientNotes);
        return patientFetch('/pharmacy/prescriptions', { method: 'POST', body: formData });
    },
    getPrescriptions: () => patientFetch('/pharmacy/prescriptions'),
    getPrescriptionById: (id) => patientFetch(`/pharmacy/prescriptions/${id}`),
    getApprovedMedicines: (id) => patientFetch(`/pharmacy/prescriptions/${id}/approved-medicines`),
    fetchPrescriptionFileBlob: async (id) => {
        const token = await getPatientToken();
        const res = await fetch(`${API_BASE}/pharmacy/prescriptions/${id}/file`, {
            headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (!res.ok) throw new Error('Unable to load prescription file');
        return res.blob();
    },
    getEssentials: (params = {}) => {
        const qs = new URLSearchParams(params).toString();
        return patientFetch(`/pharmacy/essentials${qs ? '?' + qs : ''}`);
    },
    getAddresses: () => patientFetch('/pharmacy/addresses'),
    saveAddress: (data) =>
        patientFetch('/pharmacy/addresses', { method: 'POST', body: JSON.stringify(data) }),
    updateAddress: (id, data) =>
        patientFetch(`/pharmacy/addresses/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    createOrder: (data) =>
        patientFetch('/pharmacy/orders', { method: 'POST', body: JSON.stringify(data) }),
    initiatePayment: (orderId) =>
        patientFetch(`/pharmacy/orders/${orderId}/payment/initiate`, { method: 'POST' }),
    verifyPayment: (orderId, payload) =>
        patientFetch(`/pharmacy/orders/${orderId}/payment/verify`, {
            method: 'POST',
            body: JSON.stringify(payload),
        }),
    getOrders: () => patientFetch('/pharmacy/orders'),
};

export const PharmacistAuth = {
    login: (email, password) =>
        pharmacistFetch('/pharmacy/pharmacist/login', {
            method: 'POST',
            body: JSON.stringify({ email, password }),
        }),
    logout: () => {
        localStorage.removeItem('pharmacistToken');
        localStorage.removeItem('pharmacistUser');
    },
    isLoggedIn: () => !!localStorage.getItem('pharmacistToken'),
    getUser: () => {
        try {
            return JSON.parse(localStorage.getItem('pharmacistUser'));
        } catch {
            return null;
        }
    },
};

export const PharmacistApi = {
    getPrescriptions: (params = {}) => {
        const qs = new URLSearchParams(params).toString();
        return pharmacistFetch(`/pharmacy/pharmacist/prescriptions${qs ? '?' + qs : ''}`);
    },
    getPrescriptionById: (id) => pharmacistFetch(`/pharmacy/pharmacist/prescriptions/${id}`),
    fetchPrescriptionFileBlob: async (id) => {
        const token = getPharmacistToken();
        const res = await fetch(`${API_BASE}/pharmacy/pharmacist/prescriptions/${id}/file`, {
            headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (!res.ok) throw new Error('Unable to load prescription document');
        return res.blob();
    },
    getCatalogMedicines: (search = '') =>
        pharmacistFetch(`/pharmacy/pharmacist/catalog-medicines${search ? `?search=${encodeURIComponent(search)}` : ''}`),
    verifyPrescription: (id, payload) =>
        pharmacistFetch(`/pharmacy/pharmacist/prescriptions/${id}/verify`, {
            method: 'POST',
            body: JSON.stringify(payload),
        }),
};

export const PharmacyManageApi = {
    getInventory: (params = {}) => {
        const qs = new URLSearchParams(params).toString();
        return manageFetch(`/pharmacy/manage/inventory${qs ? '?' + qs : ''}`);
    },
    createInventoryItem: (data) =>
        manageFetch('/pharmacy/manage/inventory', { method: 'POST', body: JSON.stringify(data) }),
    updateInventoryItem: (id, data) =>
        manageFetch(`/pharmacy/manage/inventory/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    getOrders: (params = {}) => {
        const qs = new URLSearchParams(params).toString();
        return manageFetch(`/pharmacy/manage/orders${qs ? '?' + qs : ''}`);
    },
    updateOrderStatus: (id, orderStatus, note) =>
        manageFetch(`/pharmacy/manage/orders/${id}/status`, {
            method: 'PUT',
            body: JSON.stringify({ orderStatus, note }),
        }),
    getAuditLogs: (params = {}) => {
        const qs = new URLSearchParams(params).toString();
        return manageFetch(`/pharmacy/manage/audit-logs${qs ? '?' + qs : ''}`);
    },
};

