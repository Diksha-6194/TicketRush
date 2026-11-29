function createBootstrapAdmin(pool) {
    return async (email) => {
        if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
            throw new Error('Provide a valid email address for an existing account.');
        }

        const client = await pool.connect();
        let transactionStarted = false;

        try {
            await client.query('BEGIN');
            transactionStarted = true;
            await client.query(
                'SELECT pg_advisory_xact_lock(hashtextextended($1, 0))',
                ['ticketrush:first-admin-bootstrap']
            );

            const existingAdmin = await client.query(
                "SELECT id FROM users WHERE role = 'admin' LIMIT 1"
            );
            if (existingAdmin.rowCount > 0) {
                throw new Error('An administrator already exists; bootstrap is one-time.');
            }

            const account = await client.query(
                'SELECT id, role FROM users WHERE lower(email) = $1 FOR UPDATE',
                [email.trim().toLowerCase()]
            );
            if (account.rowCount === 0) {
                throw new Error('No existing account matches that email address.');
            }
            if (account.rows[0].role !== 'customer') {
                throw new Error('Only an existing customer account can be bootstrapped.');
            }

            const promoted = await client.query(
                "UPDATE users SET role = 'admin', updated_at = NOW() WHERE id = $1 AND role = 'customer' RETURNING id, email, role",
                [account.rows[0].id]
            );
            if (promoted.rowCount !== 1) {
                throw new Error('The account role changed before it could be promoted.');
            }

            await client.query('COMMIT');
            transactionStarted = false;
            return promoted.rows[0];
        } catch (error) {
            if (transactionStarted) {
                await client.query('ROLLBACK');
            }
            throw error;
        } finally {
            client.release();
        }
    };
}

async function main() {
    const emailArgument = process.argv.indexOf('--email');
    const email = emailArgument >= 0 ? process.argv[emailArgument + 1] : '';
    if (!email || email.startsWith('--')) {
        throw new Error('Usage: npm run bootstrap-admin -- --email <existing-account-email>');
    }

    require('dotenv').config({ path: require('node:path').join(__dirname, '../../.env') });
    const pool = require('../config/db');

    try {
        const admin = await createBootstrapAdmin(pool)(email);
        console.log(`Bootstrapped administrator account ${admin.id}.`);
    } finally {
        await pool.end();
    }
}

if (require.main === module) {
    main().catch((error) => {
        console.error(`Administrator bootstrap failed: ${error.message}`);
        process.exitCode = 1;
    });
}

module.exports = { createBootstrapAdmin };
