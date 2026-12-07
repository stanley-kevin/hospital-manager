/**
 * Appointment model — PostgreSQL query helpers
 */
const pool = require('../config/db');

function parseId(id) {
    const num = Number(id);
    return Number.isInteger(num) && num > 0 ? num : null;
}

function formatAppointment(row) {
    if (!row) return null;
    const email = row.patient_email || row.patient_user_email || '';
    return {
        ...row,
        doctorName: row.doctor_name,
        patientName: row.patient_name,
        patientPhone: row.patient_phone,
        patientEmail: email,
        email,
    };
}

const Appointment = {
    async findByPatient({ userId, firebaseUid, email }) {
        const conditions = [];
        const params = [];
        let i = 1;

        const numUserId = parseId(userId);
        if (numUserId) {
            conditions.push(`patient_id = $${i++}`);
            params.push(numUserId);
        }
        if (firebaseUid) {
            conditions.push(`patient_firebase_uid = $${i++}`);
            params.push(firebaseUid);
        }
        if (email) {
            conditions.push(`patient_email = $${i++}`);
            params.push(email);
        }

        if (conditions.length === 0) return [];

        const sql = `SELECT * FROM appointments WHERE ${conditions.join(' OR ')} ORDER BY created_at DESC`;
        const { rows } = await pool.query(sql, params);
        return rows.map(formatAppointment);
    },

    async findByPatientId(patientId) {
        const numId = parseId(patientId);
        if (!numId) return [];
        const { rows } = await pool.query(
            'SELECT * FROM appointments WHERE patient_id = $1 ORDER BY date DESC, time DESC',
            [numId]
        );
        return rows.map(formatAppointment);
    },

    async findAll({ status, date } = {}) {
        const conditions = [];
        const params = [];
        let i = 1;

        if (status) {
            conditions.push(`a.status = $${i++}`);
            params.push(status);
        }
        if (date) {
            conditions.push(`a.date = $${i++}`);
            params.push(date);
        }

        const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

        const sql = `
            SELECT a.*,
                   COALESCE(u.name, a.patient_name)  AS patient_user_name,
                   COALESCE(u.email, a.patient_email, '') AS patient_user_email,
                   COALESCE(u.phone, a.patient_phone) AS patient_user_phone
            FROM appointments a
            LEFT JOIN users u ON u.id = a.patient_id
            ${where}
            ORDER BY a.created_at DESC
        `;
        const { rows } = await pool.query(sql, params);
        return rows.map(formatAppointment);
    },

    async findById(id) {
        const numId = parseId(id);
        if (!numId) return null;
        const { rows } = await pool.query(
            'SELECT * FROM appointments WHERE id = $1 LIMIT 1',
            [numId]
        );
        return formatAppointment(rows[0]);
    },

    async findDuplicate({ doctorId, date, time }) {
        const numDoctorId = parseId(doctorId);
        if (!numDoctorId) return null;
        const { rows } = await pool.query(
            `SELECT * FROM appointments
             WHERE doctor_id = $1 AND date = $2 AND time = $3
               AND status IN ('pending', 'confirmed')
             LIMIT 1`,
            [numDoctorId, date, time]
        );
        return formatAppointment(rows[0]);
    },

    async create({
        patient_id,
        patient_firebase_uid,
        patient_name,
        patient_email,
        patient_phone,
        doctor_id,
        doctor_name,
        specialty,
        date,
        time,
        reason,
    }) {
        const numPatientId = parseId(patient_id);
        const numDoctorId = parseId(doctor_id);
        const { rows } = await pool.query(
            `INSERT INTO appointments
               (patient_id, patient_firebase_uid, patient_name, patient_email, patient_phone,
                doctor_id, doctor_name, specialty, date, time, reason)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
             RETURNING *`,
            [
                numPatientId,
                patient_firebase_uid || null,
                patient_name,
                patient_email || null,
                patient_phone,
                numDoctorId,
                doctor_name,
                specialty || null,
                date,
                time,
                reason || null,
            ]
        );
        return formatAppointment(rows[0]);
    },

    async update(id, fields) {
        const numId = parseId(id);
        if (!numId) return null;

        const colMap = {
            date: 'date',
            time: 'time',
            status: 'status',
            notes: 'notes',
            patientName: 'patient_name',
            patientPhone: 'patient_phone',
            reason: 'reason',
        };
        const setClauses = [];
        const params = [];
        let i = 1;

        for (const [jsKey, col] of Object.entries(colMap)) {
            if (fields[jsKey] !== undefined) {
                setClauses.push(`${col} = $${i++}`);
                params.push(fields[jsKey]);
            }
        }
        if (setClauses.length === 0) return this.findById(numId);

        setClauses.push('updated_at = NOW()');
        params.push(numId);

        const { rows } = await pool.query(
            `UPDATE appointments SET ${setClauses.join(', ')} WHERE id = $${i} RETURNING *`,
            params
        );
        return formatAppointment(rows[0]);
    },

    async count({ status, date, notStatus } = {}) {
        const conditions = [];
        const params = [];
        let i = 1;

        if (status)    { conditions.push(`status = $${i++}`);  params.push(status); }
        if (date)      { conditions.push(`date = $${i++}`);    params.push(date); }
        if (notStatus) { conditions.push(`status != $${i++}`); params.push(notStatus); }

        const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
        const { rows } = await pool.query(
            `SELECT COUNT(*)::int AS count FROM appointments ${where}`,
            params
        );
        return rows[0].count;
    },

    async findRecent(limit = 5) {
        const { rows } = await pool.query(
            'SELECT * FROM appointments ORDER BY created_at DESC LIMIT $1',
            [limit]
        );
        return rows.map(formatAppointment);
    },
};

module.exports = Appointment;
