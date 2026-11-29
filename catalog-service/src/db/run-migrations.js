const fs = require('node:fs');
const path = require('node:path');
const pool = require('../config/db');

const migrationsDirectory = path.join(__dirname, 'migrations');

async function runMigrations() {
    const client = await pool.connect();
    try {
        await client.query(`
            CREATE TABLE IF NOT EXISTS catalog_schema_migrations (
                name TEXT PRIMARY KEY,
                applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            )
        `);

        const migrations = fs.readdirSync(migrationsDirectory)
            .filter((name) => name.endsWith('.sql'))
            .sort();

        for (const name of migrations) {
            const applied = await client.query(
                'SELECT 1 FROM catalog_schema_migrations WHERE name = $1',
                [name]
            );
            if (applied.rowCount > 0) {
                continue;
            }

            const sql = fs.readFileSync(path.join(migrationsDirectory, name), 'utf8');
            await client.query('BEGIN');
            try {
                await client.query(sql);
                await client.query(
                    'INSERT INTO catalog_schema_migrations (name) VALUES ($1)',
                    [name]
                );
                await client.query('COMMIT');
            } catch (error) {
                await client.query('ROLLBACK');
                throw error;
            }
        }
    } finally {
        client.release();
    }
}

module.exports = runMigrations;
