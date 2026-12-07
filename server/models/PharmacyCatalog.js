const pool = require('../config/db');

const PharmacyCatalog = {
    async findAll({ category, search, subCategory, includeInactive = false, page = 1, limit = 50 } = {}) {
        const conditions = [];
        const params = [];
        let idx = 1;

        if (!includeInactive) {
            conditions.push('is_active = TRUE');
        }
        if (category) {
            conditions.push(`category = $${idx++}`);
            params.push(category);
        }
        if (subCategory) {
            conditions.push(`sub_category = $${idx++}`);
            params.push(subCategory);
        }
        if (search) {
            conditions.push(`(LOWER(name) LIKE $${idx} OR LOWER(COALESCE(generic_name, '')) LIKE $${idx} OR LOWER(COALESCE(description, '')) LIKE $${idx})`);
            params.push(`%${search.trim().toLowerCase()}%`);
            idx++;
        }

        const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
        const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 100);
        const safeOffset = Math.max(((Number(page) || 1) - 1) * safeLimit, 0);

        const countRes = await pool.query(`SELECT COUNT(*)::int AS total FROM medicines_catalog ${whereClause}`, params);
        const total = countRes.rows[0].total;

        const dataRes = await pool.query(
            `SELECT * FROM medicines_catalog ${whereClause}
             ORDER BY category ASC, name ASC
             LIMIT $${idx++} OFFSET $${idx++}`,
            [...params, safeLimit, safeOffset]
        );

        return { items: dataRes.rows, total, page: Number(page) || 1, limit: safeLimit };
    },

    async findById(id) {
        const numId = Number(id);
        if (!Number.isInteger(numId) || numId <= 0) return null;
        const { rows } = await pool.query('SELECT * FROM medicines_catalog WHERE id = $1 LIMIT 1', [numId]);
        return rows[0] || null;
    },

    async create(data) {
        const category = data.category === 'healthcare_essential' ? 'healthcare_essential' : 'prescription_medicine';
        const requiresPrescription = category === 'prescription_medicine';

        const { rows } = await pool.query(
            `INSERT INTO medicines_catalog
             (name, generic_name, category, sub_category, strength, dosage_form, manufacturer, price, stock_quantity, requires_prescription, is_active, description)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
             RETURNING *`,
            [
                data.name.trim(),
                data.generic_name || null,
                category,
                data.sub_category || null,
                data.strength || null,
                data.dosage_form || null,
                data.manufacturer || null,
                Number(data.price),
                Number(data.stock_quantity || 0),
                requiresPrescription,
                data.is_active !== undefined ? Boolean(data.is_active) : true,
                data.description || null,
            ]
        );
        return rows[0];
    },

    async update(id, data) {
        const existing = await this.findById(id);
        if (!existing) return null;

        const category = data.category
            ? (data.category === 'healthcare_essential' ? 'healthcare_essential' : 'prescription_medicine')
            : existing.category;
        const requiresPrescription = category === 'prescription_medicine';

        const { rows } = await pool.query(
            `UPDATE medicines_catalog
             SET name = $1,
                 generic_name = $2,
                 category = $3,
                 sub_category = $4,
                 strength = $5,
                 dosage_form = $6,
                 manufacturer = $7,
                 price = $8,
                 stock_quantity = $9,
                 requires_prescription = $10,
                 is_active = $11,
                 description = $12,
                 updated_at = NOW()
             WHERE id = $13
             RETURNING *`,
            [
                data.name !== undefined ? data.name.trim() : existing.name,
                data.generic_name !== undefined ? data.generic_name : existing.generic_name,
                category,
                data.sub_category !== undefined ? data.sub_category : existing.sub_category,
                data.strength !== undefined ? data.strength : existing.strength,
                data.dosage_form !== undefined ? data.dosage_form : existing.dosage_form,
                data.manufacturer !== undefined ? data.manufacturer : existing.manufacturer,
                data.price !== undefined ? Number(data.price) : existing.price,
                data.stock_quantity !== undefined ? Number(data.stock_quantity) : existing.stock_quantity,
                requiresPrescription,
                data.is_active !== undefined ? Boolean(data.is_active) : existing.is_active,
                data.description !== undefined ? data.description : existing.description,
                existing.id,
            ]
        );
        return rows[0];
    },
};

module.exports = PharmacyCatalog;

