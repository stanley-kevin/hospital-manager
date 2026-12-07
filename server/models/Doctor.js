/**
 * Doctor model — PostgreSQL query helpers
 */
const pool = require('../config/db');

function parseId(id) {
    const num = Number(id);
    return Number.isInteger(num) && num > 0 ? num : null;
}

const Doctor = {
    async findAll({ specialty, location, name } = {}) {
        const conditions = [];
        const params = [];
        let i = 1;

        if (specialty) {
            conditions.push(`specialty = $${i++}`);
            params.push(specialty);
        }
        if (location) {
            conditions.push(`location ILIKE $${i++}`);
            params.push(`%${location}%`);
        }
        if (name) {
            conditions.push(`name ILIKE $${i++}`);
            params.push(`%${name}%`);
        }

        const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
        const sql = `SELECT * FROM doctors ${where} ORDER BY name ASC`;
        const { rows } = await pool.query(sql, params);
        return rows;
    },

    async findAllAdmin() {
        const { rows } = await pool.query('SELECT * FROM doctors ORDER BY name ASC');
        return rows;
    },

    async findById(id) {
        const numId = parseId(id);
        if (!numId) return null;
        const { rows } = await pool.query(
            'SELECT * FROM doctors WHERE id = $1 LIMIT 1',
            [numId]
        );
        return rows[0] || null;
    },

    async create(data) {
        const availabilityStatus = data.availability_status || 'Available';
        const isAvailable =
            data.is_available !== undefined
                ? Boolean(data.is_available)
                : availabilityStatus === 'Available';

        const { rows } = await pool.query(
            `INSERT INTO doctors
               (name, specialty, designation, location, experience, availability, rating,
                is_available, bio, photo_url, initials, email, phone, availability_status)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
             RETURNING *`,
            [
                data.name,
                data.specialty,
                data.designation || null,
                data.location,
                data.experience || '5+ years',
                data.availability || 'Mon–Fri',
                data.rating ?? 4.5,
                isAvailable,
                data.bio || null,
                data.photo_url || null,
                data.initials || null,
                data.email || null,
                data.phone || null,
                availabilityStatus,
            ]
        );
        return rows[0];
    },

    async update(id, fields) {
        const numId = parseId(id);
        if (!numId) return null;

        const allowed = [
            'name', 'specialty', 'designation', 'location', 'experience',
            'availability', 'rating', 'is_available', 'bio', 'photo_url',
            'initials', 'email', 'phone', 'availability_status',
        ];
        const updatePayload = {};

        for (const key of allowed) {
            const bodyKey = key === 'is_available' ? 'isAvailable'
                          : key === 'photo_url'    ? 'photoUrl'
                          : key;
            if (fields[bodyKey] !== undefined) {
                updatePayload[key] = fields[bodyKey];
            } else if (fields[key] !== undefined) {
                updatePayload[key] = fields[key];
            }
        }

        if (updatePayload.availability_status !== undefined) {
            updatePayload.is_available = updatePayload.availability_status === 'Available';
        }

        const setClauses = [];
        const params = [];
        let i = 1;
        for (const [col, val] of Object.entries(updatePayload)) {
            setClauses.push(`${col} = $${i++}`);
            params.push(val === '' && ['email', 'phone', 'bio', 'photo_url', 'designation'].includes(col) ? null : val);
        }

        if (setClauses.length === 0) return this.findById(numId);

        setClauses.push('updated_at = NOW()');
        params.push(numId);

        const { rows } = await pool.query(
            `UPDATE doctors SET ${setClauses.join(', ')} WHERE id = $${i} RETURNING *`,
            params
        );
        return rows[0] || null;
    },

    async softDelete(id) {
        const numId = parseId(id);
        if (!numId) return null;
        const { rows } = await pool.query(
            `UPDATE doctors
             SET is_available = FALSE, availability_status = 'Unavailable', updated_at = NOW()
             WHERE id = $1
             RETURNING *`,
            [numId]
        );
        return rows[0] || null;
    },

    async deleteById(id) {
        const numId = parseId(id);
        if (!numId) return null;
        const { rows } = await pool.query(
            'DELETE FROM doctors WHERE id = $1 RETURNING *',
            [numId]
        );
        return rows[0] || null;
    },

    async count({ is_available } = {}) {
        let sql = 'SELECT COUNT(*)::int AS count FROM doctors';
        const params = [];
        if (is_available !== undefined) {
            sql += ' WHERE is_available = $1';
            params.push(is_available);
        }
        const { rows } = await pool.query(sql, params);
        return rows[0].count;
    },

    async findRecent(limit = 3) {
        const { rows } = await pool.query(
            'SELECT id, name, specialty, created_at FROM doctors ORDER BY created_at DESC LIMIT $1',
            [limit]
        );
        return rows;
    },
};

module.exports = Doctor;
