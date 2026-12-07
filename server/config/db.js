const fs = require('fs');
const path = require('path');
const { Pool, types } = require('pg');

// Return PostgreSQL DATE (OID 1082) as 'YYYY-MM-DD' string instead of Date object
types.setTypeParser(1082, (val) => val);

function buildPoolConfig() {
    const isProduction = process.env.NODE_ENV === 'production';
    const rawUrl = (process.env.DATABASE_URL || '')
        .replace('channel_binding=require&', '')
        .replace('&channel_binding=require', '')
        .replace('channel_binding=require', '')
        .trim();

    if (rawUrl) {
        const isLocalUrl =
            rawUrl.includes('localhost') ||
            rawUrl.includes('127.0.0.1') ||
            rawUrl.includes('::1');

        const useSsl =
            process.env.PGSSL === 'true' ||
            (!isLocalUrl && process.env.PGSSL !== 'false');

        return {
            connectionString: rawUrl,
            ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
            connectionTimeoutMillis: 10000,
            idleTimeoutMillis: 30000,
            max: 10,
        };
    }

    if (isProduction) {
        throw new Error('DATABASE_URL environment variable is required in production (localhost fallback is disabled).');
    }

    const osUser = process.env.USERNAME || process.env.USER || 'postgres';

    return {
        host: process.env.PGHOST || 'localhost',
        port: Number(process.env.PGPORT || 5432),
        user: process.env.PGUSER || osUser,
        password: process.env.PGPASSWORD !== undefined ? process.env.PGPASSWORD : '',
        database: process.env.PGDATABASE || 'hospitalappoint',
        ...(process.env.PGSSL === 'true' ? { ssl: { rejectUnauthorized: false } } : {}),
        connectionTimeoutMillis: 10000,
        idleTimeoutMillis: 30000,
        max: 10,
    };
}

const pool = new Pool(buildPoolConfig());

pool.on('error', (err) => {
    console.error('❌ PostgreSQL pool error:', err.message);
});

async function initSchema() {
    const schemaPath = path.join(__dirname, 'schema.sql');
    const schemaSql = fs.readFileSync(schemaPath, 'utf8');
    await pool.query(schemaSql);

    const pharmacySchemaPath = path.join(__dirname, 'pharmacy_schema.sql');
    if (fs.existsSync(pharmacySchemaPath)) {
        const pharmacySql = fs.readFileSync(pharmacySchemaPath, 'utf8');
        await pool.query(pharmacySql);
    }
}

async function withTransaction(callback) {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const result = await callback(client);
        await client.query('COMMIT');
        return result;
    } catch (err) {
        await client.query('ROLLBACK');
        throw err;
    } finally {
        client.release();
    }
}

async function connectDB() {
    try {
        await pool.query('SELECT 1');
        console.log('✅ PostgreSQL Connected');
        await initSchema();
        console.log('📐 PostgreSQL Schema verified');
    } catch (err) {
        console.error('❌ PostgreSQL connection error:', err.message);
        process.exit(1);
    }
}

pool.connectDB = connectDB;
pool.initSchema = initSchema;
pool.withTransaction = withTransaction;

module.exports = pool;
