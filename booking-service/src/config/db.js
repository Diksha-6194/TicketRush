const { Pool } = require('pg');

let connectionConfig;
if (process.env.DATABASE_URL) {
    connectionConfig = { connectionString: process.env.DATABASE_URL };
} else {
    const missing = ['DB_HOST', 'DB_NAME', 'DB_USER', 'DB_PASSWORD']
        .filter((name) => !process.env[name]);
    if (missing.length > 0) {
        throw new Error(`Database configuration missing: set DATABASE_URL or ${missing.join(', ')}`);
    }

    connectionConfig = {
        host: process.env.DB_HOST,
        port: Number(process.env.DB_PORT || 5432),
        database: process.env.DB_NAME,
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD
    };
}

const pool = new Pool({
    ...connectionConfig,
    max: 10,
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 30000
});

pool.on('error', (error) => {
    console.error('Unexpected Booking PostgreSQL pool error:', error.message);
});

module.exports = pool;
