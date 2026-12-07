const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const multer = require('multer');
const { protect } = require('../middleware/auth');
const PharmacyCatalog = require('../models/PharmacyCatalog');
const Prescription = require('../models/Prescription');
const PharmacyOrder = require('../models/PharmacyOrder');
const { runAIScreening } = require('../services/prescriptionScreeningService');
const {
    createGatewayOrder,
    generateSandboxSignature,
    verifyGatewaySignature,
    getRazorpayClient,
} = require('../services/paymentService');

const router = express.Router();

const PRIVATE_UPLOAD_DIR = path.join(__dirname, '..', 'private_uploads', 'prescriptions');
fs.mkdirSync(PRIVATE_UPLOAD_DIR, { recursive: true });

const ALLOWED_MIMES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'application/pdf']);
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, PRIVATE_UPLOAD_DIR),
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname || '').toLowerCase() || '.bin';
        cb(null, `rx_${Date.now()}_${crypto.randomUUID()}${ext}`);
    },
});

const upload = multer({
    storage,
    limits: { fileSize: MAX_FILE_SIZE },
    fileFilter: (req, file, cb) => {
        if (!ALLOWED_MIMES.has((file.mimetype || '').toLowerCase())) {
            return cb(new Error('Only JPG, JPEG, PNG, and PDF files are allowed.'));
        }
        cb(null, true);
    },
});

function validateMagicBytes(filePath, mimeType) {
    const fd = fs.openSync(filePath, 'r');
    const buf = Buffer.alloc(8);
    fs.readSync(fd, buf, 0, 8, 0);
    fs.closeSync(fd);

    if (mimeType === 'application/pdf') {
        return buf.slice(0, 4).toString('ascii') === '%PDF';
    }
    if (mimeType === 'image/png') {
        return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
    }
    if (mimeType === 'image/jpeg' || mimeType === 'image/jpg') {
        return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    }
    return false;
}

const NON_ACCUSATORY_REJECTION =
    'Your prescription could not be verified. Please upload a clear and valid prescription or contact our pharmacy team.';

function sanitizePrescriptionForPatient(rx) {
    return {
        ...rx,
        file_path: undefined,
        patient_message:
            rx.status === 'Rejected'
                ? NON_ACCUSATORY_REJECTION
                : rx.clarification_requested
                    ? 'Our pharmacy team requested a clearer image or additional details for your prescription.'
                    : null,
    };
}

// ── Upload Prescription & Trigger AI Screening ───────────────────────────────
router.post('/prescriptions', protect, (req, res, next) => {
    upload.single('prescription')(req, res, async (err) => {
        if (err) {
            return res.status(400).json({ success: false, message: err.message || 'File upload failed' });
        }
        if (!req.file) {
            return res.status(400).json({ success: false, message: 'Please attach a JPG, PNG, or PDF prescription.' });
        }

        try {
            const isValidMagic = validateMagicBytes(req.file.path, req.file.mimetype.toLowerCase());
            if (!isValidMagic) {
                fs.unlinkSync(req.file.path);
                return res.status(400).json({
                    success: false,
                    message: 'Invalid or corrupted file content. Please upload a valid JPG, PNG, or PDF.',
                });
            }

            const fileBuffer = fs.readFileSync(req.file.path);
            const fileSha256 = crypto.createHash('sha256').update(fileBuffer).digest('hex');

            const created = await Prescription.create({
                patientId: req.user.id,
                fileName: req.file.originalname,
                filePath: req.file.path,
                fileMimeType: req.file.mimetype.toLowerCase(),
                fileSize: req.file.size,
                fileSha256,
                patientNotes: req.body.patientNotes || '',
            });

            await Prescription.logAudit({
                actorType: 'patient',
                actorId: req.user.id,
                action: 'PRESCRIPTION_UPLOADED',
                entityType: 'prescription',
                entityId: created.id,
                metadata: { fileName: req.file.originalname, mimeType: req.file.mimetype, size: req.file.size },
                ipAddress: req.ip,
            });

            const screened = await runAIScreening({
                prescriptionId: created.id,
                filePath: req.file.path,
                mimeType: req.file.mimetype.toLowerCase(),
                fileSha256,
                patientAccountName: req.user.name,
            });

            await Prescription.logAudit({
                actorType: 'system',
                actorId: 'ai-screening-engine',
                action: 'AI_SCREENED',
                entityType: 'prescription',
                entityId: created.id,
                metadata: {
                    status: screened.status,
                    flagCount: Array.isArray(screened.ai_suspicious_flags) ? screened.ai_suspicious_flags.length : 0,
                },
            });

            res.status(201).json({
                success: true,
                message: 'Prescription uploaded and screened. Awaiting licensed pharmacist review.',
                prescription: sanitizePrescriptionForPatient(screened),
            });
        } catch (innerErr) {
            if (req.file && fs.existsSync(req.file.path)) {
                try { fs.unlinkSync(req.file.path); } catch { /* ignore */ }
            }
            next(innerErr);
        }
    });
});

// ── List Patient Prescriptions ───────────────────────────────────────────────
router.get('/prescriptions', protect, async (req, res, next) => {
    try {
        const list = await Prescription.findByPatient(req.user.id);
        const enriched = await Promise.all(
            list.map(async (rx) => {
                const sanitized = sanitizePrescriptionForPatient(rx);
                if (rx.status === 'Verified by Pharmacist') {
                    sanitized.approved_items = await Prescription.getApprovedItems(rx.id);
                } else {
                    sanitized.approved_items = [];
                }
                return sanitized;
            })
        );
        res.json({
            success: true,
            prescriptions: enriched,
        });
    } catch (err) {
        next(err);
    }
});

// ── Get Single Prescription + Approved Items ─────────────────────────────────
router.get('/prescriptions/:id', protect, async (req, res, next) => {
    try {
        const rx = await Prescription.findById(req.params.id);
        if (!rx || rx.patient_id !== req.user.id) {
            return res.status(404).json({ success: false, message: 'Prescription not found' });
        }
        const approvedItems = rx.status === 'Verified by Pharmacist'
            ? await Prescription.getApprovedItems(rx.id)
            : [];

        res.json({
            success: true,
            prescription: sanitizePrescriptionForPatient(rx),
            approvedItems,
        });
    } catch (err) {
        next(err);
    }
});

// ── Secure Private File Preview / Download (Owner Only) ──────────────────────
router.get('/prescriptions/:id/file', protect, async (req, res, next) => {
    try {
        const rx = await Prescription.findById(req.params.id);
        if (!rx || rx.patient_id !== req.user.id) {
            return res.status(404).json({ success: false, message: 'Prescription file not found' });
        }
        if (!rx.file_path || !fs.existsSync(rx.file_path)) {
            return res.status(404).json({ success: false, message: 'Stored file is no longer available' });
        }
        res.setHeader('Content-Type', rx.file_mime_type);
        res.setHeader('Content-Disposition', `inline; filename="${path.basename(rx.file_name)}"`);
        res.setHeader('Cache-Control', 'no-store');
        fs.createReadStream(rx.file_path).pipe(res);
    } catch (err) {
        next(err);
    }
});

// ── Approved Medicines for a Verified Prescription ───────────────────────────
router.get('/prescriptions/:id/approved-medicines', protect, async (req, res, next) => {
    try {
        const rx = await Prescription.findById(req.params.id);
        if (!rx || rx.patient_id !== req.user.id) {
            return res.status(404).json({ success: false, message: 'Prescription not found' });
        }
        if (rx.status !== 'Verified by Pharmacist') {
            return res.status(403).json({
                success: false,
                message: 'Prescription medicines can only be ordered after licensed pharmacist approval.',
            });
        }
        const approvedItems = await Prescription.getApprovedItems(rx.id);
        res.json({ success: true, prescription: sanitizePrescriptionForPatient(rx), items: approvedItems });
    } catch (err) {
        next(err);
    }
});

// ── Browse Healthcare Essentials (Non-Prescription OTC) ──────────────────────
router.get('/essentials', protect, async (req, res, next) => {
    try {
        const { search, subCategory, page, limit } = req.query;
        const result = await PharmacyCatalog.findAll({
            category: 'healthcare_essential',
            search,
            subCategory,
            page,
            limit,
        });
        res.json({ success: true, ...result });
    } catch (err) {
        next(err);
    }
});

// ── Patient Delivery Addresses ───────────────────────────────────────────────
router.get('/addresses', protect, async (req, res, next) => {
    try {
        const addresses = await PharmacyOrder.getAddresses(req.user.id);
        res.json({
            success: true,
            addresses,
            patientProfile: {
                name: req.user.name,
                email: req.user.email,
                phone: req.user.phone || '',
            },
        });
    } catch (err) {
        next(err);
    }
});

router.post('/addresses', protect, async (req, res, next) => {
    try {
        const { recipientName, phone, addressLine1, city, state, pincode } = req.body;
        if (!recipientName || !phone || !addressLine1 || !city || !state || !pincode) {
            return res.status(400).json({ success: false, message: 'Please complete all required delivery address fields.' });
        }
        const saved = await PharmacyOrder.saveAddress(req.user.id, {
            ...req.body,
            email: req.body.email || req.user.email,
        });
        res.status(201).json({ success: true, address: saved });
    } catch (err) {
        next(err);
    }
});

router.put('/addresses/:id', protect, async (req, res, next) => {
    try {
        const saved = await PharmacyOrder.saveAddress(req.user.id, {
            ...req.body,
            id: req.params.id,
            email: req.body.email || req.user.email,
        });
        if (!saved) {
            return res.status(404).json({ success: false, message: 'Address not found' });
        }
        res.json({ success: true, address: saved });
    } catch (err) {
        next(err);
    }
});

// ── Create Pharmacy Order ────────────────────────────────────────────────────
router.post('/orders', protect, async (req, res, next) => {
    try {
        const { prescriptionId, items, deliveryAddress, paymentMethod } = req.body;
        if (!deliveryAddress || !deliveryAddress.recipientName || !deliveryAddress.phone || !deliveryAddress.addressLine1 || !deliveryAddress.city || !deliveryAddress.pincode) {
            return res.status(400).json({ success: false, message: 'Complete delivery address and contact details are required.' });
        }

        const order = await PharmacyOrder.createOrder({
            patientId: req.user.id,
            prescriptionId: prescriptionId || null,
            items,
            deliveryAddress,
            paymentMethod: paymentMethod || 'razorpay',
        });

        await Prescription.logAudit({
            actorType: 'patient',
            actorId: req.user.id,
            action: 'ORDER_CREATED',
            entityType: 'pharmacy_order',
            entityId: order.id,
            metadata: { orderNumber: order.order_number, totalAmount: order.total_amount, prescriptionId: order.prescription_id },
            ipAddress: req.ip,
        });

        res.status(201).json({ success: true, order });
    } catch (err) {
        res.status(400).json({ success: false, message: err.message || 'Unable to place order' });
    }
});

// ── Initiate Payment (Razorpay / Sandbox) ────────────────────────────────────
router.post('/orders/:id/payment/initiate', protect, async (req, res, next) => {
    try {
        const order = await PharmacyOrder.findById(req.params.id);
        if (!order || order.patient_id !== req.user.id) {
            return res.status(404).json({ success: false, message: 'Order not found' });
        }
        if (order.payment_status === 'paid') {
            return res.status(400).json({ success: false, message: 'Order is already paid' });
        }

        const gateway = await createGatewayOrder({
            orderNumber: order.order_number,
            totalAmount: order.total_amount,
        });

        await PharmacyOrder.attachGatewayOrder(order.id, gateway.gatewayOrderId);

        res.json({
            success: true,
            gateway,
            orderNumber: order.order_number,
            totalAmount: order.total_amount,
        });
    } catch (err) {
        next(err);
    }
});

// ── Verify Payment Signature Before Marking Paid ─────────────────────────────
router.post('/orders/:id/payment/verify', protect, async (req, res, next) => {
    try {
        const order = await PharmacyOrder.findById(req.params.id);
        if (!order || order.patient_id !== req.user.id) {
            return res.status(404).json({ success: false, message: 'Order not found' });
        }

        const { gatewayOrderId, gatewayPaymentId, signature, simulateSandboxSuccess } = req.body;
        const gw = getRazorpayClient();

        let effectivePaymentId = gatewayPaymentId;
        let effectiveSignature = signature;

        // Allow explicit sandbox confirmation ONLY when server is running in sandbox mode (no Razorpay keys)
        if (gw.mode === 'sandbox' && simulateSandboxSuccess === true) {
            effectivePaymentId = `pay_sandbox_${crypto.randomBytes(6).toString('hex')}`;
            effectiveSignature = generateSandboxSignature({
                gatewayOrderId: gatewayOrderId || order.payment_gateway_order_id,
                gatewayPaymentId: effectivePaymentId,
            });
        }

        const isValid = verifyGatewaySignature({
            gatewayOrderId: gatewayOrderId || order.payment_gateway_order_id,
            gatewayPaymentId: effectivePaymentId,
            signature: effectiveSignature,
        });

        if (!isValid) {
            return res.status(400).json({
                success: false,
                message: 'Payment signature verification failed. Order has not been marked as paid.',
            });
        }

        const updated = await PharmacyOrder.markPaid(order.id, effectivePaymentId);

        await Prescription.logAudit({
            actorType: 'patient',
            actorId: req.user.id,
            action: 'PAYMENT_VERIFIED',
            entityType: 'pharmacy_order',
            entityId: order.id,
            metadata: { gatewayOrderId: order.payment_gateway_order_id, gatewayPaymentId: effectivePaymentId, mode: gw.mode },
            ipAddress: req.ip,
        });

        res.json({ success: true, message: 'Payment confirmed', order: updated });
    } catch (err) {
        next(err);
    }
});

// ── Patient Order History & Delivery Tracking ────────────────────────────────
router.get('/orders', protect, async (req, res, next) => {
    try {
        const orders = await PharmacyOrder.findByPatient(req.user.id);
        res.json({ success: true, orders });
    } catch (err) {
        next(err);
    }
});

router.get('/orders/:id', protect, async (req, res, next) => {
    try {
        const order = await PharmacyOrder.findById(req.params.id);
        if (!order || order.patient_id !== req.user.id) {
            return res.status(404).json({ success: false, message: 'Order not found' });
        }
        res.json({ success: true, order });
    } catch (err) {
        next(err);
    }
});

module.exports = router;

