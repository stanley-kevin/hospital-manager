const pool = require('../config/db');

const Prescription = {
    async create({ patientId, fileName, filePath, fileMimeType, fileSize, fileSha256, patientNotes }) {
        const { rows } = await pool.query(
            `INSERT INTO prescriptions
             (patient_id, file_name, file_path, file_mime_type, file_size, file_sha256, patient_notes, status)
             VALUES ($1, $2, $3, $4, $5, $6, $7, 'Pending Verification')
             RETURNING *`,
            [patientId, fileName, filePath, fileMimeType, fileSize, fileSha256, patientNotes || null]
        );
        return rows[0];
    },

    async findDuplicatesByHash(fileSha256, excludeId = null) {
        const params = [fileSha256];
        let sql = 'SELECT id, patient_id, status, created_at FROM prescriptions WHERE file_sha256 = $1';
        if (excludeId) {
            sql += ' AND id != $2';
            params.push(excludeId);
        }
        sql += ' ORDER BY created_at DESC LIMIT 5';
        const { rows } = await pool.query(sql, params);
        return rows;
    },

    async updateAIScreening(id, { status, ocrRawText, extractedData, suspiciousFlags }) {
        const { rows } = await pool.query(
            `UPDATE prescriptions
             SET status = $1,
                 ocr_raw_text = $2,
                 ai_extracted_data = $3::jsonb,
                 ai_suspicious_flags = $4::jsonb,
                 ai_screened_at = NOW(),
                 updated_at = NOW()
             WHERE id = $5
             RETURNING *`,
            [
                status,
                ocrRawText || '',
                JSON.stringify(extractedData || {}),
                JSON.stringify(suspiciousFlags || []),
                id,
            ]
        );
        return rows[0] || null;
    },

    async findById(id) {
        const numId = Number(id);
        if (!Number.isInteger(numId) || numId <= 0) return null;
        const { rows } = await pool.query(
            `SELECT p.*,
                    u.name AS patient_account_name,
                    u.email AS patient_account_email,
                    u.phone AS patient_account_phone,
                    ph.name AS pharmacist_name,
                    ph.license_number AS pharmacist_license
             FROM prescriptions p
             JOIN users u ON u.id = p.patient_id
             LEFT JOIN pharmacists ph ON ph.id = p.verified_by_pharmacist_id
             WHERE p.id = $1
             LIMIT 1`,
            [numId]
        );
        return rows[0] || null;
    },

    async findByPatient(patientId) {
        const { rows } = await pool.query(
            `SELECT p.id, p.patient_id, p.file_name, p.file_mime_type, p.file_size,
                    p.patient_notes, p.status, p.ai_extracted_data, p.ai_suspicious_flags,
                    p.ai_screened_at, p.verification_notes, p.rejection_reason,
                    p.clarification_requested, p.verified_at, p.expires_at, p.created_at,
                    ph.name AS pharmacist_name, ph.license_number AS pharmacist_license
             FROM prescriptions p
             LEFT JOIN pharmacists ph ON ph.id = p.verified_by_pharmacist_id
             WHERE p.patient_id = $1
             ORDER BY p.created_at DESC`,
            [patientId]
        );
        return rows;
    },

    async findAllForPharmacist({ status, suspiciousOnly, search, page = 1, limit = 15 } = {}) {
        const conditions = [];
        const params = [];
        let idx = 1;

        if (status) {
            conditions.push(`p.status = $${idx++}`);
            params.push(status);
        }
        if (suspiciousOnly === true || suspiciousOnly === 'true') {
            conditions.push(`jsonb_array_length(COALESCE(p.ai_suspicious_flags, '[]'::jsonb)) > 0`);
        }
        if (search) {
            conditions.push(
                `(LOWER(u.name) LIKE $${idx} OR LOWER(u.email) LIKE $${idx} OR LOWER(p.file_name) LIKE $${idx} OR LOWER(COALESCE(p.ai_extracted_data->>'doctorName', '')) LIKE $${idx})`
            );
            params.push(`%${search.trim().toLowerCase()}%`);
            idx++;
        }

        const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
        const safeLimit = Math.min(Math.max(Number(limit) || 15, 1), 100);
        const safeOffset = Math.max(((Number(page) || 1) - 1) * safeLimit, 0);

        const countRes = await pool.query(
            `SELECT COUNT(*)::int AS total
             FROM prescriptions p
             JOIN users u ON u.id = p.patient_id
             ${whereClause}`,
            params
        );
        const total = countRes.rows[0].total;

        const dataRes = await pool.query(
            `SELECT p.id, p.patient_id, p.file_name, p.file_mime_type, p.file_size,
                    p.patient_notes, p.status, p.ai_extracted_data, p.ai_suspicious_flags,
                    p.ai_screened_at, p.verification_notes, p.rejection_reason,
                    p.clarification_requested, p.verified_at, p.expires_at, p.created_at,
                    u.name AS patient_account_name, u.email AS patient_account_email, u.phone AS patient_account_phone,
                    ph.name AS pharmacist_name, ph.license_number AS pharmacist_license
             FROM prescriptions p
             JOIN users u ON u.id = p.patient_id
             LEFT JOIN pharmacists ph ON ph.id = p.verified_by_pharmacist_id
             ${whereClause}
             ORDER BY p.created_at DESC
             LIMIT $${idx++} OFFSET $${idx++}`,
            [...params, safeLimit, safeOffset]
        );

        return { items: dataRes.rows, total, page: Number(page) || 1, limit: safeLimit };
    },

    async verifyByPharmacist({ prescriptionId, pharmacistId, decision, notes, rejectionReason, expiresAt, approvedItems = [] }) {
        return pool.withTransaction(async (client) => {
            let nextStatus = 'Verified by Pharmacist';
            let clarificationRequested = false;

            if (decision === 'reject') {
                nextStatus = 'Rejected';
            } else if (decision === 'request_clearer') {
                nextStatus = 'Requires Pharmacist Review';
                clarificationRequested = true;
            } else if (decision === 'expired') {
                nextStatus = 'Expired';
            }

            const { rows } = await client.query(
                `UPDATE prescriptions
                 SET status = $1,
                     verified_by_pharmacist_id = $2,
                     verification_notes = $3,
                     rejection_reason = $4,
                     clarification_requested = $5,
                     verified_at = CASE WHEN $1 = 'Verified by Pharmacist' THEN NOW() ELSE verified_at END,
                     expires_at = $6,
                     updated_at = NOW()
                 WHERE id = $7
                 RETURNING *`,
                [
                    nextStatus,
                    pharmacistId,
                    notes || null,
                    decision === 'reject' ? (rejectionReason || 'Prescription could not be verified.') : null,
                    clarificationRequested,
                    expiresAt || null,
                    prescriptionId,
                ]
            );

            const updated = rows[0];
            if (!updated) return null;

            if (decision === 'approve') {
                await client.query('DELETE FROM prescription_approved_items WHERE prescription_id = $1', [prescriptionId]);

                for (const item of approvedItems) {
                    let resolvedMedicineId = Number(item.medicineId);

                    if (!resolvedMedicineId && item.prescribedName) {
                        const existingMed = await client.query(
                            `SELECT id FROM medicines_catalog WHERE LOWER(name) = LOWER($1) AND category = 'prescription_medicine' LIMIT 1`,
                            [item.prescribedName.trim()]
                        );
                        if (existingMed.rows[0]) {
                            resolvedMedicineId = existingMed.rows[0].id;
                        } else {
                            const insertedMed = await client.query(
                                `INSERT INTO medicines_catalog
                                 (name, generic_name, category, sub_category, strength, dosage_form, manufacturer, price, stock_quantity, requires_prescription, is_active, description, image_url)
                                 VALUES ($1, $2, 'prescription_medicine', 'Prescribed Medication', $3, 'Unit', 'Hospital Pharmacy', $4, $5, TRUE, TRUE, 'Pharmacist-verified prescribed medication.', $6)
                                 RETURNING id`,
                                [
                                    item.prescribedName.trim(),
                                    item.prescribedName.trim(),
                                    item.strength || item.dosage || 'Standard',
                                    Number(item.price) >= 0 ? Number(item.price) : 120.00,
                                    Number(item.stockQuantity) > 0 ? Number(item.stockQuantity) : 100,
                                    /capsule/i.test(item.prescribedName) ? '/assets/pharmacy/rx-capsule.jpg' : '/assets/pharmacy/rx-tablet.svg',
                                ]
                            );
                            resolvedMedicineId = insertedMed.rows[0].id;
                        }
                    }

                    if (!resolvedMedicineId) continue;

                    await client.query(
                        `INSERT INTO prescription_approved_items
                         (prescription_id, medicine_id, prescribed_name, strength, dosage, frequency, duration, approved_quantity, allow_generic_equivalent)
                         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
                        [
                            prescriptionId,
                            resolvedMedicineId,
                            item.prescribedName,
                            item.strength || null,
                            item.dosage || null,
                            item.frequency || null,
                            item.duration || null,
                            Number(item.approvedQuantity) || 1,
                            Boolean(item.allowGenericEquivalent),
                        ]
                    );
                }
            }

            return updated;
        });
    },

    async getApprovedItems(prescriptionId) {
        const { rows } = await pool.query(
            `SELECT pai.*,
                    mc.name AS catalog_name,
                    mc.generic_name,
                    mc.strength AS catalog_strength,
                    mc.dosage_form,
                    mc.manufacturer,
                    mc.price,
                    mc.stock_quantity,
                    mc.is_active,
                    mc.requires_prescription,
                    mc.image_url
             FROM prescription_approved_items pai
             JOIN medicines_catalog mc ON mc.id = pai.medicine_id
             WHERE pai.prescription_id = $1
             ORDER BY pai.id ASC`,
            [prescriptionId]
        );
        return rows;
    },

    async logAudit({ actorType, actorId, action, entityType, entityId, metadata = {}, ipAddress = null }) {
        await pool.query(
            `INSERT INTO pharmacy_audit_logs (actor_type, actor_id, action, entity_type, entity_id, metadata, ip_address)
             VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7)`,
            [actorType, actorId ? String(actorId) : null, action, entityType, entityId || null, JSON.stringify(metadata), ipAddress]
        );
    },

    async getAuditLogs({ limit = 50, page = 1 } = {}) {
        const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 100);
        const safeOffset = Math.max(((Number(page) || 1) - 1) * safeLimit, 0);
        const { rows } = await pool.query(
            `SELECT * FROM pharmacy_audit_logs ORDER BY created_at DESC LIMIT $1 OFFSET $2`,
            [safeLimit, safeOffset]
        );
        return rows;
    },
};

module.exports = Prescription;

