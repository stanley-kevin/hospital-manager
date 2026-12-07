/**
 * User model — PostgreSQL query helpers
 */
const pool = require('../config/db');

function parseId(id) {
    const num = Number(id);
    return Number.isInteger(num) && num > 0 ? num : null;
}

const USER_COLUMNS = 'id, firebase_uid, name, email, role, phone, created_at, updated_at';

const User = {
    async findByFirebaseUid(firebaseUid) {
        if (!firebaseUid) return null;
        const { rows } = await pool.query(
            `SELECT ${USER_COLUMNS} FROM users WHERE firebase_uid = $1 LIMIT 1`,
            [firebaseUid]
        );
        return rows[0] || null;
    },

    async findByEmail(email) {
        if (!email) return null;
        const { rows } = await pool.query(
            `SELECT ${USER_COLUMNS} FROM users WHERE email = $1 LIMIT 1`,
            [email]
        );
        return rows[0] || null;
    },

    async findById(id) {
        const numId = parseId(id);
        if (!numId) return null;
        const { rows } = await pool.query(
            `SELECT ${USER_COLUMNS} FROM users WHERE id = $1 LIMIT 1`,
            [numId]
        );
        return rows[0] || null;
    },

    async upsertByFirebaseUid({ firebaseUid, email, name }) {
        let existing = null;
        if (firebaseUid) {
            existing = await this.findByFirebaseUid(firebaseUid);
        }
        if (!existing && email) {
            existing = await this.findByEmail(email);
        }

        if (existing) {
            const { rows } = await pool.query(
                `UPDATE users
                 SET firebase_uid = COALESCE($1, firebase_uid),
                     email        = COALESCE($2, email),
                     name         = COALESCE($3, name),
                     updated_at   = NOW()
                 WHERE id = $4
                 RETURNING ${USER_COLUMNS}`,
                [firebaseUid || null, email || null, name || null, existing.id]
            );
            return rows[0] || null;
        }

        const { rows } = await pool.query(
            `INSERT INTO users (firebase_uid, email, name, role, password)
             VALUES ($1, $2, $3, 'user', 'firebase-managed')
             RETURNING ${USER_COLUMNS}`,
            [firebaseUid || null, email, name]
        );
        return rows[0] || null;
    },

    async findAll({ role } = {}) {
        let sql = `SELECT ${USER_COLUMNS} FROM users`;
        const params = [];
        if (role) {
            sql += ' WHERE role = $1';
            params.push(role);
        }
        sql += ' ORDER BY created_at DESC';
        const { rows } = await pool.query(sql, params);
        return rows;
    },

    async deleteById(id) {
        const numId = parseId(id);
        if (!numId) return null;
        const { rows } = await pool.query(
            `DELETE FROM users WHERE id = $1 RETURNING ${USER_COLUMNS}`,
            [numId]
        );
        return rows[0] || null;
    },

    async countByRole(role) {
        const { rows } = await pool.query(
            'SELECT COUNT(*)::int AS count FROM users WHERE role = $1',
            [role]
        );
        return rows[0].count;
    },
};

module.exports = User;
