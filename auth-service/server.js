
require('dotenv').config({ path: require('path').join(__dirname, '.env') });
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const pool = require('./src/config/db');
const authRoutes = require('./src/routes/auth.routes');
const errorHandler = require('./src/middleware/error-handler');
const runMigrations = require('./src/db/run-migrations');

const app = express();
const corsOriginSetting = process.env.CORS_ORIGIN
    || (process.env.NODE_ENV === 'production' ? '' : 'http://localhost:5173,http://localhost:8080');
const allowedOrigins = new Set(corsOriginSetting.split(',').map((origin) => origin.trim()).filter(Boolean));

if (allowedOrigins.size === 0 || allowedOrigins.has('*')) {
    throw new Error('CORS_ORIGIN must be a comma-separated list of explicit origins; wildcard is not supported');
}

app.use(helmet());
app.use(cors({
    origin: (requestOrigin, callback) => callback(null, allowedOrigins.has(requestOrigin))
}));
app.use(morgan('dev'));
app.use(express.json());

app.get('/health', async (req, res) => {
    try {
        await pool.query('SELECT 1');
        return res.status(200).json({
            success: true,
            service: 'TicketRush Auth Service',
            status: 'healthy'
        });
    } catch (error) {
        console.error('Auth health check failed:', error.message);
        return res.status(503).json({
            success: false,
            service: 'TicketRush Auth Service',
            status: 'unhealthy'
        });
    }
});

app.use('/api/auth', authRoutes);
app.use((req, res) => {
    res.status(404).json({ success: false, message: 'Route not found' });
});
app.use(errorHandler);

const port = Number(process.env.PORT || 3001);
let server;

async function startServer() {
    try {
        if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
            throw new Error('JWT_SECRET must be set to at least 32 characters');
        }

        await runMigrations();
        await pool.query('SELECT 1');
        server = app.listen(port, () => {
            console.log(`Auth Service running on port ${port}`);
        });
    } catch (error) {
        console.error('Auth Service startup failed:', error.message);
        await pool.end();
        process.exitCode = 1;
    }
}

async function shutdown(signal) {
    console.log(`${signal} received; shutting down Auth Service`);
    if (server) {
        await new Promise((resolve) => server.close(resolve));
    }
    await pool.end();
}

if (require.main === module) {
    startServer();
    process.once('SIGINT', () => shutdown('SIGINT'));
    process.once('SIGTERM', () => shutdown('SIGTERM'));
}

module.exports = { app, startServer };
