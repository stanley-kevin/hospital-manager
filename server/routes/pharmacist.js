const fs = require('fs');
const path = require('path');
const express = require('express');
const jwt = require('jsonwebtoken');
const Pharmacist = require('../models/Pharmacist');
const Prescription = require('../models/Prescription');
const PharmacyCatalog = require('../models/PharmacyCatalog');
const { protectPharmacist } = require('../middleware/pharmacistAuth');

const router = express.Router();

// ── Pharmacist Login (Strictly Separate from General Admin) ──────────────────
router.post('/login', async (req, res, next) => {
    try {
        const { email, password } = req.body;
        if (!email || !password) {
            return res.status(400).json({ success: false, message: 'Email and password are required' });
        }

        await Pharmacist.ensureDefaultPharmacist();
        const pharmacist = await Pharmacist.findByEmail(email);

        if (!pharmacist || !pharmacist.is_active) {
            return res.status(401).json({ success: false, message: 'Invalid pharmacist credentials' });
        }

        const isMatch = await Pharmacist.verifyPassword(password, pharmacist.password_hash);
        if (!isMatch) {
            return res.status(401).json({ success: false, message: 'Invalid pharmacist credentials' });
        }

        const token = jwt.sign(
            {
                role: 'pharmacist',
                pharmacistId: pharmacist.id,
                email: pharmacist.email,
                name: pharmacist.name,
                licenseNumber: pharmacist.license_number,
            },
            process.env.JWT_SECRET,
            { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
        );

        res.json({
            success: true,
            token,
            pharmacist: {
                id: pharmacist.id,
                name: pharmacist.name,
                email: pharmacist.email,
                licenseNumber: pharmacist.license_number,
                qualification: pharmacist.qualification,
                role: 'pharmacist',
            },
        });
    } catch (err) {
        next(err);
    }
});

// ── Current Pharmacist Profile ───────────────────────────────────────────────
router.get('/me', protectPharmacist, async (req, res, next) => {
    try {
        const pharmacist = await Pharmacist.findById(req.pharmacist.id);
        if (!pharmacist) {
            return res.status(404).json({ success: false, message: 'Pharmacist not found' });
        }
        res.json({ success: true, pharmacist });
    } catch (err) {
        next(err);
    }
});

// ── List Prescriptions with Search, Filter & Pagination ──────────────────────
router.get('/prescriptions', protectPharmacist, async (req, res, next) => {
    try {
        const { status, suspiciousOnly, search, page, limit } = req.query;
        const result = await Prescription.findAllForPharmacist({
            status: status || undefined,
            suspiciousOnly,
            search: search || undefined,
            page,
            limit,
        });
        res.json({ success: true, ...result });
    } catch (err) {
        next(err);
    }
});

// ── Get Full Prescription Details for Verification ───────────────────────────
router.get('/prescriptions/:id', protectPharmacist, async (req, res, next) => {
    try {
        const rx = await Prescription.findById(req.params.id);
        if (!rx) {
            return res.status(404).json({ success: false, message: 'Prescription not found' });
        }
        const approvedItems = await Prescription.getApprovedItems(rx.id);
        res.json({ success: true, prescription: { ...rx, file_path: undefined }, approvedItems });
    } catch (err) {
        next(err);
    }
});

// ── Stream Prescription Document (Audit-Logged) ──────────────────────────────
router.get('/prescriptions/:id/file', protectPharmacist, async (req, res, next) => {
    try {
        const rx = await Prescription.findById(req.params.id);
        if (!rx || !rx.file_path || !fs.existsSync(rx.file_path)) {
            return res.status(404).json({ success: false, message: 'Prescription file not found' });
        }

        await Prescription.logAudit({
            actorType: 'pharmacist',
            actorId: req.pharmacist.id,
            action: 'PRESCRIPTION_VIEWED',
            entityType: 'prescription',
            entityId: rx.id,
            metadata: { licenseNumber: req.pharmacist.licenseNumber },
            ipAddress: req.ip,
        });

        res.setHeader('Content-Type', rx.file_mime_type);
        res.setHeader('Content-Disposition', `inline; filename="${path.basename(rx.file_name)}"`);
        res.setHeader('Cache-Control', 'no-store');
        fs.createReadStream(rx.file_path).pipe(res);
    } catch (err) {
        next(err);
    }
});

// ── Search Prescription Medicines in Catalog (for Mapping Approved Items) ────
router.get('/catalog-medicines', protectPharmacist, async (req, res, next) => {
    try {
        const { search } = req.query;
        const result = await PharmacyCatalog.findAll({
            category: 'prescription_medicine',
            search,
            limit: 50,
        });
        res.json({ success: true, items: result.items });
    } catch (err) {
        next(err);
    }
});

// ── Pharmacist Verification Action (Approve / Reject / Request Clearer / Expired)
router.post('/prescriptions/:id/verify', protectPharmacist, async (req, res, next) => {
    try {
        const { decision, notes, rejectionReason, expiresAt, approvedItems } = req.body;
        if (!['approve', 'reject', 'request_clearer', 'expired'].includes(decision)) {
            return res.status(400).json({ success: false, message: 'Invalid verification decision.' });
        }

        if (decision === 'approve' && (!Array.isArray(approvedItems) || approvedItems.length === 0)) {
            return res.status(400).json({
                success: false,
                message: 'Please map at least one approved medicine from the pharmacy catalog before approving.',
            });
        }

        if (decision === 'reject' && !rejectionReason) {
            return res.status(400).json({ success: false, message: 'Please provide a rejection reason.' });
        }

        const updated = await Prescription.verifyByPharmacist({
            prescriptionId: Number(req.params.id),
            pharmacistId: req.pharmacist.id,
            decision,
            notes,
            rejectionReason,
            expiresAt,
            approvedItems: approvedItems || [],
        });

        if (!updated) {
            return res.status(404).json({ success: false, message: 'Prescription not found' });
        }

        await Prescription.logAudit({
            actorType: 'pharmacist',
            actorId: req.pharmacist.id,
            action: `PRESCRIPTION_${decision.toUpperCase()}`,
            entityType: 'prescription',
            entityId: updated.id,
            metadata: {
                licenseNumber: req.pharmacist.licenseNumber,
                decision,
                approvedItemCount: Array.isArray(approvedItems) ? approvedItems.length : 0,
            },
            ipAddress: req.ip,
        });

        res.json({ success: true, prescription: { ...updated, file_path: undefined } });
    } catch (err) {
        next(err);
    }
});

module.exports = router;

