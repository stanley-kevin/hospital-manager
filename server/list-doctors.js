const dotenv = require('dotenv');
dotenv.config();

const pool = require('./config/db');
const Doctor = require('./models/Doctor');

(async () => {
    try {
        const docs = await Doctor.findAllAdmin();
        console.log('--- Doctors in PostgreSQL database ---');
        console.log(docs.map(d => ({
            id: d.id,
            name: d.name,
            specialty: d.specialty,
            is_available: d.is_available,
            availability_status: d.availability_status,
        })));
        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    } finally {
        await pool.end();
    }
})();
