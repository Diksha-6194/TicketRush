const test = require('node:test');
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { once } = require('node:events');
const express = require('express');
const jwt = require('jsonwebtoken');
const createEventRouter = require('../src/routes/event.routes');

const jwtSecret = randomBytes(32).toString('hex');
const eventId = 'c86a5ff8-92c7-4e31-b13b-f35cd69d3155';
const createdEventId = '10a9ce56-7af7-4f4a-86da-0471e8786461';
process.env.JWT_SECRET = jwtSecret;

function createTestController() {
    const events = new Map([[eventId, { id: eventId, title: 'Test event' }]]);
    return {
        list(req, res) {
            return res.json({ success: true, events: [...events.values()] });
        },
        getById(req, res) {
            return res.json({ success: true, event: events.get(req.params.id) });
        },
        create(req, res) {
            const event = { id: createdEventId, ...req.body };
            events.set(createdEventId, event);
            return res.status(201).json({ success: true, event });
        },
        update(req, res) {
            const event = { ...events.get(req.params.id), ...req.body };
            events.set(req.params.id, event);
            return res.json({ success: true, event });
        },
        remove(req, res) {
            events.delete(req.params.id);
            return res.status(204).end();
        }
    };
}

function createToken(role = 'customer') {
    const payload = { sub: 'c8db0710-5d70-4e20-9d4f-4f6c1a429b59' };
    if (role !== null) {
        payload.role = role;
    }
    return jwt.sign(payload, jwtSecret, {
        algorithm: 'HS256',
        issuer: 'ticketrush-auth',
        audience: 'ticketrush-api',
        expiresIn: '5m'
    });
}

async function startTestServer(t) {
    const app = express();
    app.use(express.json());
    app.use('/api/events', createEventRouter(createTestController()));
    const server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    t.after(() => new Promise((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
    }));

    return `http://127.0.0.1:${server.address().port}/api/events`;
}

async function request(baseUrl, method, path = '/', token) {
    return fetch(`${baseUrl}${path}`, {
        method,
        headers: {
            ...(token ? { authorization: `Bearer ${token}` } : {}),
            ...(method !== 'GET' ? { 'content-type': 'application/json' } : {})
        },
        ...(method !== 'GET' ? { body: JSON.stringify({ title: 'Updated event' }) } : {})
    });
}

test('event creation rejects unauthenticated requests', async (t) => {
    const baseUrl = await startTestServer(t);
    const response = await request(baseUrl, 'POST');

    assert.equal(response.status, 401);
});

test('customer and roleless legacy tokens cannot mutate events', async (t) => {
    const baseUrl = await startTestServer(t);

    for (const token of [createToken('customer'), createToken(null)]) {
        assert.equal((await request(baseUrl, 'POST', '/', token)).status, 403);
        assert.equal((await request(baseUrl, 'PUT', `/${eventId}`, token)).status, 403);
        assert.equal((await request(baseUrl, 'DELETE', `/${eventId}`, token)).status, 403);
    }
});

for (const role of ['admin', 'organizer']) {
    test(`${role} can create, update, and delete events`, async (t) => {
        const baseUrl = await startTestServer(t);
        const token = createToken(role);

        assert.equal((await request(baseUrl, 'POST', '/', token)).status, 201);
        assert.equal((await request(baseUrl, 'PUT', `/${eventId}`, token)).status, 200);
        assert.equal((await request(baseUrl, 'DELETE', `/${eventId}`, token)).status, 204);
    });
}

test('public event listing remains accessible without a token', async (t) => {
    const baseUrl = await startTestServer(t);
    const response = await request(baseUrl, 'GET');

    assert.equal(response.status, 200);
    assert.equal((await response.json()).events[0].id, eventId);
});
