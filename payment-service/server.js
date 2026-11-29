require('dotenv').config({ path: require('node:path').join(__dirname, '.env') });

const express = require('express');
const helmet = require('helmet');
const morgan = require('morgan');
const pool = require('./src/config/db');
const paymentRoutes = require('./src/routes/payment.routes');
const { errorHandler } = require('./src/middleware/error-handler');
const runMigrations = require('./src/db/run-migrations');

const app = express();
app.use(helmet());
app.use(morgan('dev'));
app.use(express.json({ limit: '1mb' }));

app.get('/health', async (req, res) => {
    try {
        await pool.query('SELECT 1 FROM payments LIMIT 0');
        await pool.query('SELECT 1 FROM bookings LIMIT 0');
        return res.status(200).json({
            success: true,
            service: 'TicketRush Payment Service',
            status: 'healthy'
        });
    } catch (error) {
        console.error('Payment health check failed:', error.message);
        return res.status(503).json({
            success: false,
            service: 'TicketRush Payment Service',
            status: 'unhealthy'
        });
    }
});

app.use('/api/payments', paymentRoutes);
app.use((req, res) => {
    res.status(404).json({ success: false, message: 'Route not found' });
});
app.use(errorHandler);

const port = Number(process.env.PORT || 3004);
let server;

async function startServer() {
    if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
        throw new Error('JWT_SECRET must be set to at least 32 characters');
    }

    await runMigrations();
    await pool.query('SELECT 1 FROM bookings LIMIT 0');
    server = app.listen(port, () => {
        console.log(`Payment Service running on port ${port}`);
    });
}

async function shutdown(signal) {
    console.log(`${signal} received; shutting down Payment Service`);
    if (server) await new Promise((resolve) => server.close(resolve));
    await pool.end();
}

if (require.main === module) {
    startServer().catch(async (error) => {
        console.error('Payment Service startup failed:', error.message);
        await pool.end();
        process.exitCode = 1;
    });
    process.once('SIGINT', () => shutdown('SIGINT'));
    process.once('SIGTERM', () => shutdown('SIGTERM'));
}

module.exports = { app, startServer };
