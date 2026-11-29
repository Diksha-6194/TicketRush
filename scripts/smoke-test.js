const assert = require('node:assert/strict');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

const gatewayUrl = process.env.GATEWAY_URL || 'http://localhost:3000';
const authUrl = process.env.AUTH_SERVICE_URL || 'http://localhost:3001';
const testName = 'TicketRush Smoke Test';
const password = `TicketRush-${randomUUID()}`;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function createDatabasePool() {
    const authServicePath = path.resolve(__dirname, '../auth-service');
    let Pool;
    let dotenv;
    try {
        ({ Pool } = require(require.resolve('pg', { paths: [authServicePath] })));
        dotenv = require(require.resolve('dotenv', { paths: [authServicePath] }));
    } catch {
        throw new Error('Auth Service dependencies are required for safe smoke-test cleanup; run npm --prefix auth-service ci');
    }

    dotenv.config({ path: path.resolve(__dirname, '../.env'), quiet: true });

    const connectionString = process.env.SMOKE_TEST_DATABASE_URL || process.env.DATABASE_URL;
    let connectionConfig;
    if (connectionString) {
        connectionConfig = { connectionString };
    } else {
        const user = process.env.DB_USER || process.env.POSTGRES_USER;
        const passwordValue = process.env.DB_PASSWORD || process.env.POSTGRES_PASSWORD;
        const database = process.env.DB_NAME || process.env.POSTGRES_DB;
        if (!user || !passwordValue || !database) {
            throw new Error('Database configuration is required for safe smoke-test cleanup');
        }

        connectionConfig = {
            host: process.env.SMOKE_TEST_DB_HOST || process.env.DB_HOST || '127.0.0.1',
            port: Number(process.env.SMOKE_TEST_DB_PORT || process.env.DB_PORT || process.env.POSTGRES_PORT || 5432),
            user,
            password: passwordValue,
            database
        };
    }

    return new Pool({ ...connectionConfig, connectionTimeoutMillis: 5000 });
}

async function request(baseUrl, route, { method = 'GET', body, token } = {}) {
    const headers = {};
    if (body) {
        headers['Content-Type'] = 'application/json';
    }
    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    let response;
    try {
        response = await fetch(`${baseUrl}${route}`, {
            method,
            headers,
            body: body ? JSON.stringify(body) : undefined
        });
    } catch {
        throw new Error(`${method} ${route} request failed`);
    }

    const text = await response.text();
    let data = {};
    let invalidJson = false;
    try {
        data = text ? JSON.parse(text) : {};
    } catch {
        invalidJson = true;
    }
    return { status: response.status, data, invalidJson };
}

function assertJson(result, method, route) {
    assert.equal(result.invalidJson, false, `${method} ${route} returned non-JSON (${result.status})`);
}

async function createTestAccount(pool, createdAccounts, invalidEmail = false) {
    for (let attempt = 0; attempt < 5; attempt += 1) {
        const email = invalidEmail
            ? `not-an-email-${randomUUID()}`
            : `smoke-${randomUUID()}@example.test`;
        const existing = await pool.query(
            'SELECT 1 FROM users WHERE lower(email) = $1 LIMIT 1',
            [email]
        );
        if (existing.rowCount === 0) {
            const account = { email, id: null, cleanupEligible: true };
            createdAccounts.push(account);
            return account;
        }
    }

    throw new Error('Could not generate an unused smoke-test email');
}

async function checkHealth(baseUrl, service) {
    const result = await request(baseUrl, '/health');
    assertJson(result, 'GET', '/health');
    assert.equal(result.status, 200, `${service} health should return 200`);
    assert.equal(result.data.success, true);
    console.log(`PASS ${service} health`);
}

async function checkAuthFlow(baseUrl, label, pool, createdAccounts) {
    const account = await createTestAccount(pool, createdAccounts);
    const user = { name: testName, email: account.email, password };
    const invalidAccount = await createTestAccount(pool, createdAccounts, true);

    const invalidSignup = await request(baseUrl, '/api/auth/signup', {
        method: 'POST',
        body: { ...user, email: invalidAccount.email }
    });
    if (invalidSignup.status >= 400 && invalidSignup.status < 500) {
        invalidAccount.cleanupEligible = false;
    }
    assertJson(invalidSignup, 'POST', '/api/auth/signup');
    assert.equal(invalidSignup.status, 400, `${label} invalid signup should return 400`);
    console.log(`PASS ${label} validates signup input`);

    const signup = await request(baseUrl, '/api/auth/signup', {
        method: 'POST',
        body: user
    });
    if (signup.status === 201) {
        const id = signup.data?.user?.id;
        account.id = typeof id === 'string' && uuidPattern.test(id) ? id : null;
    } else if (signup.status >= 400 && signup.status < 500) {
        account.cleanupEligible = false;
    }
    assertJson(signup, 'POST', '/api/auth/signup');
    assert.equal(signup.status, 201, `${label} signup should return 201`);
    assert.ok(signup.data.token, `${label} signup should return a JWT`);
    assert.equal(signup.data.user.email, account.email);
    assert.equal('password_hash' in signup.data.user, false);
    assert.equal('password' in signup.data.user, false);
    console.log(`PASS ${label} signup`);

    const duplicate = await request(baseUrl, '/api/auth/signup', {
        method: 'POST',
        body: user
    });
    assertJson(duplicate, 'POST', '/api/auth/signup');
    assert.equal(duplicate.status, 409, `${label} duplicate signup should return 409`);
    console.log(`PASS ${label} duplicate signup`);

    const wrongPassword = await request(baseUrl, '/api/auth/login', {
        method: 'POST',
        body: { email: account.email, password: `${password}-wrong` }
    });
    assertJson(wrongPassword, 'POST', '/api/auth/login');
    assert.equal(wrongPassword.status, 401, `${label} invalid password should return 401`);
    console.log(`PASS ${label} rejects incorrect password`);

    const missingToken = await request(baseUrl, '/api/auth/me');
    assertJson(missingToken, 'GET', '/api/auth/me');
    assert.equal(missingToken.status, 401, `${label} /me should reject missing JWT`);

    const invalidToken = await request(baseUrl, '/api/auth/me', { token: 'not-a-jwt' });
    assertJson(invalidToken, 'GET', '/api/auth/me');
    assert.equal(invalidToken.status, 401, `${label} /me should reject invalid JWT`);
    console.log(`PASS ${label} protected route rejects missing/invalid JWT`);

    const login = await request(baseUrl, '/api/auth/login', {
        method: 'POST',
        body: { email: account.email, password }
    });
    assertJson(login, 'POST', '/api/auth/login');
    assert.equal(login.status, 200, `${label} login should return 200`);
    assert.ok(login.data.token, `${label} login should return a JWT`);
    assert.equal('password_hash' in login.data.user, false);
    console.log(`PASS ${label} login`);

    const profile = await request(baseUrl, '/api/auth/me', { token: login.data.token });
    assertJson(profile, 'GET', '/api/auth/me');
    assert.equal(profile.status, 200, `${label} /me should accept a valid JWT`);
    assert.equal(profile.data.user.id, signup.data.user.id);
    assert.equal('password_hash' in profile.data.user, false);
    console.log(`PASS ${label} protected route accepts JWT`);
}

async function cleanupAccounts(pool, createdAccounts) {
    let cleanupFailed = false;

    for (const account of createdAccounts) {
        if (!account.cleanupEligible) continue;

        try {
            const result = account.id
                ? await pool.query(
                    'DELETE FROM users WHERE id = $1::uuid AND lower(email) = $2 AND name = $3 RETURNING id',
                    [account.id, account.email, testName]
                )
                : await pool.query(
                    'DELETE FROM users WHERE lower(email) = $1 AND name = $2 RETURNING id',
                    [account.email, testName]
                );

            if (result.rowCount > 1) {
                throw new Error('More than one row matched a unique smoke-test account');
            }
            if (result.rowCount === 1) {
                console.log('PASS cleanup removed one account created by this smoke-test run');
            } else {
                const remaining = await pool.query(
                    'SELECT 1 FROM users WHERE lower(email) = $1 LIMIT 1',
                    [account.email]
                );
                if (remaining.rowCount > 0) {
                    throw new Error('A smoke-test account still exists after cleanup');
                }
            }
        } catch {
            console.error('FAIL cleanup could not remove a smoke-test account; no account details were logged');
            cleanupFailed = true;
        }
    }

    return cleanupFailed;
}

async function main() {
    let pool;
    let testFailed = false;
    let cleanupFailed = false;
    const createdAccounts = [];

    try {
        pool = createDatabasePool();
        const readiness = await pool.query(
            "SELECT to_regclass('public.users') IS NOT NULL AS users_table_exists"
        );
        if (!readiness.rows[0]?.users_table_exists) {
            throw new Error('Auth users table is not available; no smoke-test accounts were created');
        }

        await checkHealth(authUrl, 'Auth Service');
        await checkHealth(gatewayUrl, 'API Gateway');
        await checkAuthFlow(authUrl, 'Direct Auth Service', pool, createdAccounts);
        await checkAuthFlow(gatewayUrl, 'API Gateway', pool, createdAccounts);
    } catch (error) {
        testFailed = true;
        console.error(`Smoke test failed: ${error.message}`);
    } finally {
        if (pool) {
            try {
                cleanupFailed = await cleanupAccounts(pool, createdAccounts);
            } catch {
                console.error('FAIL cleanup encountered an unexpected error; no account details were logged');
                cleanupFailed = true;
            }
            try {
                await pool.end();
            } catch {
                console.error('FAIL closing the smoke-test database connection');
                cleanupFailed = true;
            }
        }
    }

    if (testFailed || cleanupFailed) {
        process.exitCode = 1;
    } else {
        console.log('All TicketRush API smoke tests passed and test accounts were cleaned up.');
    }
}

main().catch(() => {
    console.error('Smoke test setup failed; no sensitive details were logged');
    process.exitCode = 1;
});
