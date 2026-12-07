const bcrypt = require('bcryptjs');
const pool = require('../config/db');

const PHARMACIST_COLUMNS = 'id, name, email, license_number, qualification, is_active, created_at, updated_at';

const Pharmacist = {
    async findByEmail(email) {
        if (!email) return null;
        const { rows } = await pool.query(
            `SELECT ${PHARMACIST_COLUMNS}, password_hash FROM pharmacists WHERE LOWER(email) = LOWER($1) LIMIT 1`,
            [email.trim()]
        );
        return rows[0] || null;
    },

    async findById(id) {
        const numId = Number(id);
        if (!Number.isInteger(numId) || numId <= 0) return null;
        const { rows } = await pool.query(
            `SELECT ${PHARMACIST_COLUMNS} FROM pharmacists WHERE id = $1 LIMIT 1`,
            [numId]
        );
        return rows[0] || null;
    },

    async findAll() {
        const { rows } = await pool.query(
            `SELECT ${PHARMACIST_COLUMNS} FROM pharmacists ORDER BY created_at DESC`
        );
        return rows;
    },

    async create({ name, email, password, licenseNumber, qualification }) {
        const passwordHash = await bcrypt.hash(password, 10);
        const { rows } = await pool.query(
            `INSERT INTO pharmacists (name, email, password_hash, license_number, qualification)
             VALUES ($1, LOWER($2), $3, $4, $5)
             RETURNING ${PHARMACIST_COLUMNS}`,
            [
                name.trim(),
                email.trim(),
                passwordHash,
                licenseNumber.trim(),
                qualification || 'B.Pharm / Registered Pharmacist',
            ]
        );
        return rows[0];
    },

    async verifyPassword(plainPassword, passwordHash) {
        return bcrypt.compare(plainPassword, passwordHash);
    },

    async ensureDefaultPharmacist() {
        const { rows } = await pool.query('SELECT COUNT(*)::int AS count FROM pharmacists');
        if (rows[0].count > 0) return;

        const defaultEmail = process.env.PHARMACIST_EMAIL || 'pharmacist@hospital.com';
        const defaultPassword = process.env.PHARMACIST_PASSWORD || 'Pharma@123';
        const defaultLicense = process.env.PHARMACIST_LICENSE || 'IN-PHARM-2026-0041';

        await this.create({
            name: 'Dr. Ananya Verma (Chief Pharmacist)',
            email: defaultEmail,
            password: defaultPassword,
            licenseNumber: defaultLicense,
            qualification: 'M.Pharm, Registered Pharmacist (State Pharmacy Council)',
        });
    },
};

module.exports = Pharmacist;

