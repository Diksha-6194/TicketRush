const test = require('node:test');
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const jwt = require('jsonwebtoken');
const { createAuthController } = require('../src/controllers/auth.controller');
const { createBootstrapAdmin } = require('../src/scripts/bootstrap-admin');

const jwtSecret = randomBytes(32).toString('hex');
const testPassword = randomBytes(16).toString('base64url');
process.env.JWT_SECRET = jwtSecret;

function createResponse() {
    return {
        statusCode: 200,
        body: undefined,
        status(code) {
            this.statusCode = code;
            return this;
        },
        json(body) {
            this.body = body;
            return this;
        }
    };
}

function tokenRole(response) {
    const payload = jwt.verify(response.body.token, jwtSecret, {
        algorithms: ['HS256'],
        issuer: 'ticketrush-auth',
        audience: 'ticketrush-api'
    });
    return payload.role;
}

test('signup rejects client-supplied roles without creating an account', async () => {
    let signupCalls = 0;
    const controller = createAuthController({
        async signup() {
            signupCalls += 1;
        }
    });
    const response = createResponse();

    await controller.signup({
        body: {
            name: 'Example User',
            email: 'user@example.com',
            password: testPassword,
            role: 'admin'
        }
    }, response, assert.ifError);

    assert.equal(response.statusCode, 400);
    assert.equal(signupCalls, 0);
});

test('signup signs the database-returned customer role into the token', async () => {
    const controller = createAuthController({
        async signup() {
            return {
                id: 'a0c91d52-1192-47ee-8be3-1d145d26d3e2',
                name: 'Example User',
                email: 'user@example.com',
                role: 'customer'
            };
        }
    });
    const response = createResponse();

    await controller.signup({
        body: {
            name: 'Example User',
            email: 'user@example.com',
            password: testPassword
        }
    }, response, assert.ifError);

    assert.equal(response.statusCode, 201);
    assert.equal(response.body.user.role, 'customer');
    assert.equal(tokenRole(response), 'customer');
});

test('login signs the database-returned role rather than a request role', async () => {
    const controller = createAuthController({
        async login() {
            return {
                id: 'a0c91d52-1192-47ee-8be3-1d145d26d3e2',
                name: 'Example User',
                email: 'user@example.com',
                role: 'organizer'
            };
        }
    });
    const response = createResponse();

    await controller.login({
        body: {
            email: 'user@example.com',
            password: testPassword,
            role: 'admin'
        }
    }, response, assert.ifError);

    assert.equal(response.statusCode, 200);
    assert.equal(tokenRole(response), 'organizer');
});

function createBootstrapPool(users) {
    let snapshot;
    const client = {
        async query(sql, values = []) {
            if (sql === 'BEGIN') {
                snapshot = users.map((user) => ({ ...user }));
                return { rowCount: null, rows: [] };
            }
            if (sql.startsWith('SELECT pg_advisory_xact_lock')) {
                return { rowCount: 1, rows: [{}] };
            }
            if (sql.includes("WHERE role = 'admin'")) {
                const admins = users.filter((user) => user.role === 'admin');
                return { rowCount: admins.length, rows: admins.slice(0, 1) };
            }
            if (sql.startsWith('SELECT id, role FROM users')) {
                const account = users.find((user) => user.email === values[0]);
                return {
                    rowCount: account ? 1 : 0,
                    rows: account ? [{ id: account.id, role: account.role }] : []
                };
            }
            if (sql.startsWith('UPDATE users SET role')) {
                const account = users.find((user) => user.id === values[0] && user.role === 'customer');
                if (!account) {
                    return { rowCount: 0, rows: [] };
                }
                account.role = 'admin';
                return { rowCount: 1, rows: [{ ...account }] };
            }
            if (sql === 'COMMIT') {
                snapshot = undefined;
                return { rowCount: null, rows: [] };
            }
            if (sql === 'ROLLBACK') {
                users.splice(0, users.length, ...snapshot);
                snapshot = undefined;
                return { rowCount: null, rows: [] };
            }
            throw new Error(`Unexpected SQL in bootstrap test: ${sql}`);
        },
        release() {}
    };

    return { async connect() { return client; } };
}

test('local bootstrap promotes only an existing customer while no admin exists', async () => {
    const users = [{
        id: 'a0c91d52-1192-47ee-8be3-1d145d26d3e2',
        email: 'admin-candidate@example.com',
        role: 'customer'
    }];
    const promote = createBootstrapAdmin(createBootstrapPool(users));

    const admin = await promote('ADMIN-CANDIDATE@example.com');

    assert.equal(admin.role, 'admin');
    assert.equal(users[0].role, 'admin');
});

test('local bootstrap refuses promotion when an administrator already exists', async () => {
    const users = [
        { id: 'admin-id', email: 'admin@example.com', role: 'admin' },
        { id: 'customer-id', email: 'user@example.com', role: 'customer' }
    ];
    const promote = createBootstrapAdmin(createBootstrapPool(users));

    await assert.rejects(promote('user@example.com'), /administrator already exists/);
    assert.equal(users[1].role, 'customer');
});
