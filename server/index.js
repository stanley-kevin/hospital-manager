const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const errorHandler = require('./middleware/errorHandler');

// Load env vars
dotenv.config();

const pool = require('./config/db');

const app = express();

// ── Middleware ──────────────────────────────────────────────────────────────
app.use(cors({
    origin: function (origin, callback) {
        // Allow requests with no origin (like server-to-server or curl)
        if (!origin) return callback(null, true);

        const defaultOrigins = [
            'https://hospital-manager-fe.vercel.app',
            'https://hospital-management-tbjv.onrender.com',
        ];
        const envOrigins = process.env.CLIENT_URL
            ? process.env.CLIENT_URL.split(',').map(url => url.trim().replace(/\/$/, ''))
            : [];
        const allowedOrigins = [...new Set([...defaultOrigins, ...envOrigins])];

        const isLocalhost = origin.startsWith('http://localhost:') || origin.startsWith('http://127.0.0.1:');

        if (isLocalhost || allowedOrigins.includes(origin)) {
            callback(null, true);
        } else {
            console.warn(`CORS blocked request from origin: ${origin}`);
            callback(new Error('Not allowed by CORS'));
        }
    },
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// ── Routes ──────────────────────────────────────────────────────────────────
app.get('/api/health', async (req, res) => {
    try {
        await pool.query('SELECT 1');
        res.json({
            success: true,
            status: 'OK',
            database: 'PostgreSQL connected',
            message: '🏥 Hospital Appointment Server is running (PostgreSQL)',
        });
    } catch (err) {
        res.status(503).json({
            success: false,
            status: 'ERROR',
            database: 'PostgreSQL unavailable',
            message: err.message,
        });
    }
});

app.use('/api/auth', require('./routes/auth'));
app.use('/api/doctors', require('./routes/doctors'));
app.use('/api/appointments', require('./routes/appointments'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/pharmacy', require('./routes/pharmacy'));
app.use('/api/pharmacy/pharmacist', require('./routes/pharmacist'));
app.use('/api/pharmacy/manage', require('./routes/pharmacyManage'));

// ── 404 ─────────────────────────────────────────────────────────────────────
app.use((req, res) => {
    res.status(404).json({ success: false, message: `Route ${req.originalUrl} not found` });
});

// ── Global Error Handler ─────────────────────────────────────────────────────
app.use(errorHandler);

// ── Start Server after PostgreSQL connects ──────────────────────────────────
const PORT = process.env.PORT || 5000;

async function startServer() {
    await pool.connectDB();
    app.listen(PORT, () => {
        console.log(`🚀 Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
        console.log(`   Database:     PostgreSQL`);
        console.log(`   Health:       http://localhost:${PORT}/api/health`);
        console.log(`   Auth:         http://localhost:${PORT}/api/auth`);
        console.log(`   Doctors:      http://localhost:${PORT}/api/doctors`);
        console.log(`   Appointments: http://localhost:${PORT}/api/appointments`);
        console.log(`   Admin:        http://localhost:${PORT}/api/admin`);
    });
}

if (require.main === module) {
    startServer();
}

module.exports = app;
