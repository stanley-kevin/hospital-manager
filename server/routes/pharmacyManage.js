const express = require('express');
const { protectAdmin } = require('../middleware/adminAuth');
const { protectPharmacistOrAdmin } = require('../middleware/pharmacistAuth');
const PharmacyCatalog = require('../models/PharmacyCatalog');
const PharmacyOrder = require('../models/PharmacyOrder');
const Prescription = require('../models/Prescription');
const Pharmacist = require('../models/Pharmacist');

const router = express.Router();

// ── Medicine & Healthcare Essentials Inventory ───────────────────────────────
router.get('/inventory', protectPharmacistOrAdmin, async (req, res, next) => {
    try {
        const { category, search, page, limit } = req.query;
        const result = await PharmacyCatalog.findAll({
            category: category || undefined,
            search: search || undefined,
            includeInactive: true,
            page,
            limit,
        });
        res.json({ success: true, ...result });
    } catch (err) {
        next(err);
    }
});

router.post('/inventory', protectPharmacistOrAdmin, async (req, res, next) => {
    try {
        const { name, category, price } = req.body;
        if (!name || !category || price === undefined) {
            return res.status(400).json({ success: false, message: 'Name, category, and price are required.' });
        }
        const item = await PharmacyCatalog.create(req.body);
        await Prescription.logAudit({
            actorType: req.actor.type,
            actorId: req.actor.id,
            action: 'INVENTORY_ITEM_CREATED',
            entityType: 'medicines_catalog',
            entityId: item.id,
            metadata: { name: item.name, category: item.category },
            ipAddress: req.ip,
        });
        res.status(201).json({ success: true, item });
    } catch (err) {
        next(err);
    }
});

router.put('/inventory/:id', protectPharmacistOrAdmin, async (req, res, next) => {
    try {
        const updated = await PharmacyCatalog.update(req.params.id, req.body);
        if (!updated) {
            return res.status(404).json({ success: false, message: 'Catalog item not found' });
        }
        await Prescription.logAudit({
            actorType: req.actor.type,
            actorId: req.actor.id,
            action: 'INVENTORY_ITEM_UPDATED',
            entityType: 'medicines_catalog',
            entityId: updated.id,
            metadata: { stock_quantity: updated.stock_quantity, price: updated.price },
            ipAddress: req.ip,
        });
        res.json({ success: true, item: updated });
    } catch (err) {
        next(err);
    }
});

// ── Order & Delivery Management ──────────────────────────────────────────────
router.get('/orders', protectPharmacistOrAdmin, async (req, res, next) => {
    try {
        const { status, paymentStatus, search, page, limit } = req.query;
        const result = await PharmacyOrder.findAllManage({
            status: status || undefined,
            paymentStatus: paymentStatus || undefined,
            search: search || undefined,
            page,
            limit,
        });
        res.json({ success: true, ...result });
    } catch (err) {
        next(err);
    }
});

router.put('/orders/:id/status', protectPharmacistOrAdmin, async (req, res, next) => {
    try {
        const { orderStatus, note } = req.body;
        const updated = await PharmacyOrder.updateOrderStatus(req.params.id, orderStatus, note);
        if (!updated) {
            return res.status(404).json({ success: false, message: 'Order not found' });
        }
        await Prescription.logAudit({
            actorType: req.actor.type,
            actorId: req.actor.id,
            action: 'ORDER_STATUS_UPDATED',
            entityType: 'pharmacy_order',
            entityId: updated.id,
            metadata: { orderStatus, note },
            ipAddress: req.ip,
        });
        res.json({ success: true, order: updated });
    } catch (err) {
        res.status(400).json({ success: false, message: err.message });
    }
});

// ── Audit Logs ───────────────────────────────────────────────────────────────
router.get('/audit-logs', protectPharmacistOrAdmin, async (req, res, next) => {
    try {
        const logs = await Prescription.getAuditLogs({ page: req.query.page, limit: req.query.limit });
        res.json({ success: true, logs });
    } catch (err) {
        next(err);
    }
});

// ── Licensed Pharmacist Account Management (Admin Only) ──────────────────────
router.get('/pharmacists', protectAdmin, async (req, res, next) => {
    try {
        await Pharmacist.ensureDefaultPharmacist();
        const pharmacists = await Pharmacist.findAll();
        res.json({ success: true, pharmacists });
    } catch (err) {
        next(err);
    }
});

router.post('/pharmacists', protectAdmin, async (req, res, next) => {
    try {
        const { name, email, password, licenseNumber, qualification } = req.body;
        if (!name || !email || !password || !licenseNumber) {
            return res.status(400).json({
                success: false,
                message: 'Name, email, password, and pharmacy license number are required.',
            });
        }
        const created = await Pharmacist.create({ name, email, password, licenseNumber, qualification });
        res.status(201).json({ success: true, pharmacist: created });
    } catch (err) {
        next(err);
    }
});

module.exports = router;

