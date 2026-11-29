const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const createServiceProxy = require('../src/middleware/create-service-proxy');

async function assertUnavailable(pathFilter, serviceName, path) {
    const app = express();
    app.use(createServiceProxy({
        pathFilter,
        target: 'http://127.0.0.1:1',
        serviceName
    }));

    const server = app.listen(0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
    const { port } = server.address();

    try {
        const response = await fetch(`http://127.0.0.1:${port}${path}`);
        assert.equal(response.status, 503);
        assert.deepEqual(await response.json(), {
            success: false,
            message: `${serviceName} is currently unavailable`
        });
    } finally {
        await new Promise((resolve, reject) => {
            server.close((error) => error ? reject(error) : resolve());
        });
    }
}

test('returns a clear 503 response when Catalog is unavailable', async () => {
    await assertUnavailable('/api/events', 'Catalog Service', '/api/events');
});

test('returns a clear 503 response when Booking is unavailable', async () => {
    await assertUnavailable('/api/bookings', 'Booking Service', '/api/bookings/my');
});

test('returns a clear 503 response when Payment is unavailable', async () => {
    await assertUnavailable('/api/payments', 'Payment Service', '/api/payments/my');
});
