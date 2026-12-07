const crypto = require('crypto');
const pool = require('../config/db');

const ORDER_STATUSES = [
    'Order Placed',
    'Pharmacist Approved',
    'Preparing Order',
    'Dispatched',
    'Out for Delivery',
    'Delivered',
    'Cancelled',
];

const PharmacyOrder = {
    ORDER_STATUSES,

    async getAddresses(patientId) {
        const { rows } = await pool.query(
            `SELECT * FROM patient_addresses WHERE patient_id = $1 ORDER BY is_default DESC, updated_at DESC`,
            [patientId]
        );
        return rows;
    },

    async saveAddress(patientId, data) {
        return pool.withTransaction(async (client) => {
            if (data.isDefault) {
                await client.query('UPDATE patient_addresses SET is_default = FALSE WHERE patient_id = $1', [patientId]);
            }
            if (data.id) {
                const { rows } = await client.query(
                    `UPDATE patient_addresses
                     SET label = $1, recipient_name = $2, phone = $3, email = $4,
                         address_line1 = $5, address_line2 = $6, city = $7, state = $8,
                         pincode = $9, is_default = $10, updated_at = NOW()
                     WHERE id = $11 AND patient_id = $12
                     RETURNING *`,
                    [
                        data.label || 'Home',
                        data.recipientName,
                        data.phone,
                        data.email || null,
                        data.addressLine1,
                        data.addressLine2 || null,
                        data.city,
                        data.state,
                        data.pincode,
                        Boolean(data.isDefault),
                        Number(data.id),
                        patientId,
                    ]
                );
                return rows[0] || null;
            }
            const { rows } = await client.query(
                `INSERT INTO patient_addresses
                 (patient_id, label, recipient_name, phone, email, address_line1, address_line2, city, state, pincode, is_default)
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
                 RETURNING *`,
                [
                    patientId,
                    data.label || 'Home',
                    data.recipientName,
                    data.phone,
                    data.email || null,
                    data.addressLine1,
                    data.addressLine2 || null,
                    data.city,
                    data.state,
                    data.pincode,
                    data.isDefault !== undefined ? Boolean(data.isDefault) : true,
                ]
            );
            return rows[0];
        });
    },

    async createOrder({ patientId, prescriptionId = null, items = [], deliveryAddress, paymentMethod = 'razorpay' }) {
        if (!Array.isArray(items) || items.length === 0) {
            throw new Error('Order must include at least one item.');
        }

        return pool.withTransaction(async (client) => {
            let rx = null;
            let approvedMap = new Map();

            if (prescriptionId) {
                const rxRes = await client.query(
                    'SELECT * FROM prescriptions WHERE id = $1 AND patient_id = $2 LIMIT 1',
                    [Number(prescriptionId), patientId]
                );
                rx = rxRes.rows[0];
                if (!rx) {
                    throw new Error('Prescription not found for your account.');
                }
                if (rx.status !== 'Verified by Pharmacist') {
                    throw new Error('Prescription must be verified by a licensed pharmacist before ordering prescription medicines.');
                }
                if (rx.expires_at && new Date(rx.expires_at) < new Date(new Date().toDateString())) {
                    throw new Error('This prescription has expired.');
                }

                const approvedRes = await client.query(
                    'SELECT * FROM prescription_approved_items WHERE prescription_id = $1',
                    [rx.id]
                );
                for (const row of approvedRes.rows) {
                    approvedMap.set(row.medicine_id, row);
                }
            }

            let subtotal = 0;
            const resolvedItems = [];

            for (const reqItem of items) {
                const medId = Number(reqItem.medicineId);
                const qty = Number(reqItem.quantity);
                if (!Number.isInteger(medId) || !Number.isInteger(qty) || qty <= 0) {
                    throw new Error('Invalid medicine item or quantity.');
                }

                const medRes = await client.query(
                    'SELECT * FROM medicines_catalog WHERE id = $1 AND is_active = TRUE FOR UPDATE',
                    [medId]
                );
                const med = medRes.rows[0];
                if (!med) {
                    throw new Error(`Item #${medId} is not available.`);
                }
                if (med.stock_quantity < qty) {
                    throw new Error(`Insufficient stock for ${med.name}. Available: ${med.stock_quantity}`);
                }

                let prescriptionItemId = null;
                if (med.requires_prescription) {
                    if (!rx) {
                        throw new Error(`${med.name} requires a pharmacist-verified prescription.`);
                    }
                    const approved = approvedMap.get(med.id);
                    if (!approved) {
                        throw new Error(`Unauthorized substitution blocked: ${med.name} is not on your pharmacist-approved prescription.`);
                    }
                    if (qty > approved.approved_quantity) {
                        throw new Error(`Requested quantity (${qty}) exceeds pharmacist-approved quantity (${approved.approved_quantity}) for ${med.name}.`);
                    }
                    prescriptionItemId = approved.id;
                }

                // Decrement stock
                await client.query(
                    'UPDATE medicines_catalog SET stock_quantity = stock_quantity - $1, updated_at = NOW() WHERE id = $2',
                    [qty, med.id]
                );

                const unitPrice = Number(med.price);
                const lineTotal = Number((unitPrice * qty).toFixed(2));
                subtotal = Number((subtotal + lineTotal).toFixed(2));

                resolvedItems.push({
                    medicineId: med.id,
                    prescriptionItemId,
                    itemName: med.name,
                    unitPrice,
                    quantity: qty,
                    lineTotal,
                    requiresPrescription: med.requires_prescription,
                });
            }

            const deliveryCharge = subtotal >= 500 ? 0 : 40;
            const totalAmount = Number((subtotal + deliveryCharge).toFixed(2));
            const orderNumber = `RX-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

            const initialStatus = rx ? 'Pharmacist Approved' : 'Order Placed';
            const statusHistory = [
                {
                    status: 'Order Placed',
                    timestamp: new Date().toISOString(),
                    note: 'Order received by Hospital Pharmacy.',
                },
            ];
            if (rx) {
                statusHistory.push({
                    status: 'Pharmacist Approved',
                    timestamp: new Date().toISOString(),
                    note: `Linked to pharmacist-verified Prescription #${rx.id}.`,
                });
            }

            const orderRes = await client.query(
                `INSERT INTO pharmacy_orders
                 (order_number, patient_id, prescription_id, delivery_address, subtotal, delivery_charge, total_amount, payment_method, payment_status, order_status, status_history)
                 VALUES ($1, $2, $3, $4::jsonb, $5, $6, $7, $8, 'pending', $9, $10::jsonb)
                 RETURNING *`,
                [
                    orderNumber,
                    patientId,
                    rx ? rx.id : null,
                    JSON.stringify(deliveryAddress),
                    subtotal,
                    deliveryCharge,
                    totalAmount,
                    paymentMethod,
                    initialStatus,
                    JSON.stringify(statusHistory),
                ]
            );
            const order = orderRes.rows[0];

            for (const item of resolvedItems) {
                await client.query(
                    `INSERT INTO pharmacy_order_items
                     (order_id, medicine_id, prescription_item_id, item_name, unit_price, quantity, line_total, requires_prescription)
                     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
                    [
                        order.id,
                        item.medicineId,
                        item.prescriptionItemId,
                        item.itemName,
                        item.unitPrice,
                        item.quantity,
                        item.lineTotal,
                        item.requiresPrescription,
                    ]
                );
            }

            return { ...order, items: resolvedItems };
        });
    },

    async findByPatient(patientId) {
        const { rows } = await pool.query(
            `SELECT o.*,
                    COALESCE(json_agg(oi.*) FILTER (WHERE oi.id IS NOT NULL), '[]'::json) AS items
             FROM pharmacy_orders o
             LEFT JOIN pharmacy_order_items oi ON oi.order_id = o.id
             WHERE o.patient_id = $1
             GROUP BY o.id
             ORDER BY o.created_at DESC`,
            [patientId]
        );
        return rows;
    },

    async findById(id) {
        const numId = Number(id);
        if (!Number.isInteger(numId) || numId <= 0) return null;
        const { rows } = await pool.query(
            `SELECT o.*,
                    u.name AS patient_name, u.email AS patient_email, u.phone AS patient_phone,
                    COALESCE(json_agg(oi.*) FILTER (WHERE oi.id IS NOT NULL), '[]'::json) AS items
             FROM pharmacy_orders o
             JOIN users u ON u.id = o.patient_id
             LEFT JOIN pharmacy_order_items oi ON oi.order_id = o.id
             WHERE o.id = $1
             GROUP BY o.id, u.name, u.email, u.phone
             LIMIT 1`,
            [numId]
        );
        return rows[0] || null;
    },

    async findAllManage({ status, paymentStatus, search, page = 1, limit = 15 } = {}) {
        const conditions = [];
        const params = [];
        let idx = 1;

        if (status) {
            conditions.push(`o.order_status = $${idx++}`);
            params.push(status);
        }
        if (paymentStatus) {
            conditions.push(`o.payment_status = $${idx++}`);
            params.push(paymentStatus);
        }
        if (search) {
            conditions.push(`(LOWER(o.order_number) LIKE $${idx} OR LOWER(u.name) LIKE $${idx} OR LOWER(u.email) LIKE $${idx})`);
            params.push(`%${search.trim().toLowerCase()}%`);
            idx++;
        }

        const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
        const safeLimit = Math.min(Math.max(Number(limit) || 15, 1), 100);
        const safeOffset = Math.max(((Number(page) || 1) - 1) * safeLimit, 0);

        const countRes = await pool.query(
            `SELECT COUNT(*)::int AS total FROM pharmacy_orders o JOIN users u ON u.id = o.patient_id ${whereClause}`,
            params
        );

        const dataRes = await pool.query(
            `SELECT o.*, u.name AS patient_name, u.email AS patient_email, u.phone AS patient_phone,
                    COALESCE(json_agg(oi.*) FILTER (WHERE oi.id IS NOT NULL), '[]'::json) AS items
             FROM pharmacy_orders o
             JOIN users u ON u.id = o.patient_id
             LEFT JOIN pharmacy_order_items oi ON oi.order_id = o.id
             ${whereClause}
             GROUP BY o.id, u.name, u.email, u.phone
             ORDER BY o.created_at DESC
             LIMIT $${idx++} OFFSET $${idx++}`,
            [...params, safeLimit, safeOffset]
        );

        return { items: dataRes.rows, total: countRes.rows[0].total, page: Number(page) || 1, limit: safeLimit };
    },

    async attachGatewayOrder(orderId, gatewayOrderId) {
        const { rows } = await pool.query(
            `UPDATE pharmacy_orders SET payment_gateway_order_id = $1, updated_at = NOW() WHERE id = $2 RETURNING *`,
            [gatewayOrderId, orderId]
        );
        return rows[0] || null;
    },

    async markPaid(orderId, gatewayPaymentId) {
        const { rows } = await pool.query(
            `UPDATE pharmacy_orders
             SET payment_status = 'paid',
                 payment_gateway_payment_id = $1,
                 updated_at = NOW()
             WHERE id = $2
             RETURNING *`,
            [gatewayPaymentId, orderId]
        );
        return rows[0] || null;
    },

    async updateOrderStatus(orderId, nextStatus, note = '') {
        if (!ORDER_STATUSES.includes(nextStatus)) {
            throw new Error(`Invalid order status: ${nextStatus}`);
        }
        const existing = await this.findById(orderId);
        if (!existing) return null;

        const history = Array.isArray(existing.status_history) ? [...existing.status_history] : [];
        history.push({
            status: nextStatus,
            timestamp: new Date().toISOString(),
            note: note || `Order updated to ${nextStatus}`,
        });

        const { rows } = await pool.query(
            `UPDATE pharmacy_orders
             SET order_status = $1,
                 status_history = $2::jsonb,
                 updated_at = NOW()
             WHERE id = $3
             RETURNING *`,
            [nextStatus, JSON.stringify(history), orderId]
        );
        return rows[0] || null;
    },
};

module.exports = PharmacyOrder;

