
require('dotenv').config({ path: require('path').join(__dirname, '.env') });

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const createServiceProxy = require('./src/middleware/create-service-proxy');
const createRateLimiter = require('./src/middleware/rate-limiter');

const app = express();
const authServiceUrl = process.env.AUTH_SERVICE_URL || 'http://localhost:3001';
const catalogServiceUrl = process.env.CATALOG_SERVICE_URL || 'http://localhost:3002';
const bookingServiceUrl = process.env.BOOKING_SERVICE_URL || 'http://localhost:3003';
const paymentServiceUrl = process.env.PAYMENT_SERVICE_URL || 'http://localhost:3004';
const corsOriginSetting = process.env.CORS_ORIGIN
    || (process.env.NODE_ENV === 'production' ? '' : 'http://localhost:5173,http://localhost:8080');
const allowedOrigins = new Set(corsOriginSetting.split(',').map((origin) => origin.trim()).filter(Boolean));

if (allowedOrigins.size === 0 || allowedOrigins.has('*')) {
    throw new Error('CORS_ORIGIN must be a comma-separated list of explicit origins; wildcard is not supported');
}

if (process.env.TRUSTED_PROXY_IP) {
    const trustedProxyIp = process.env.TRUSTED_PROXY_IP;
    app.set('trust proxy', (address) =>
        address === trustedProxyIp || address === `::ffff:${trustedProxyIp}`);
}

app.use(helmet());
app.use(cors({
    origin: (requestOrigin, callback) => callback(null, allowedOrigins.has(requestOrigin))
}));
app.use(morgan('dev'));
app.use(createRateLimiter({
    windowMs: 15 * 60 * 1000,
    maxRequests: Number(process.env.RATE_LIMIT_MAX || 100)
}));

app.get('/health', (req, res) => {
    res.status(200).json({
        success: true,
        service: 'TicketRush API Gateway',
        status: 'healthy'
    });
});

app.use(createServiceProxy({
    pathFilter: '/api/auth',
    target: authServiceUrl,
    serviceName: 'Auth Service'
}));

app.use(createServiceProxy({
    pathFilter: '/api/events',
    target: catalogServiceUrl,
    serviceName: 'Catalog Service'
}));

app.use(createServiceProxy({
    pathFilter: '/api/bookings',
    target: bookingServiceUrl,
    serviceName: 'Booking Service'
}));

app.use(createServiceProxy({
    pathFilter: '/api/payments',
    target: paymentServiceUrl,
    serviceName: 'Payment Service'
}));

app.use(express.json());
app.use((req, res) => {
    res.status(404).json({ success: false, message: 'Route not found' });
});

const port = Number(process.env.PORT || 3000);
const server = app.listen(port, () => {
    console.log(`API Gateway running on port ${port}; Auth Service: ${authServiceUrl}; Catalog Service: ${catalogServiceUrl}; Booking Service: ${bookingServiceUrl}; Payment Service: ${paymentServiceUrl}`);
});

async function shutdown(signal) {
    console.log(`${signal} received; shutting down API Gateway`);
    await new Promise((resolve) => server.close(resolve));
}

process.once('SIGINT', () => shutdown('SIGINT'));
process.once('SIGTERM', () => shutdown('SIGTERM'));
