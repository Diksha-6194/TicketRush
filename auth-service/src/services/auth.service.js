
const bcrypt = require('bcryptjs');
const pool = require('../config/db');

const publicUserColumns = 'id, name, email, role, created_at';

const signup = async (name, email, password) => {
    const existing = await pool.query(
        'SELECT id FROM users WHERE lower(email) = $1 LIMIT 1',
        [email]
    );
    if (existing.rowCount > 0) {
        const error = new Error('Email already registered');
        error.statusCode = 409;
        error.code = 'EMAIL_ALREADY_REGISTERED';
        throw error;
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const result = await pool.query(
        `INSERT INTO users (name, email, password_hash)
         VALUES ($1, $2, $3)
         RETURNING ${publicUserColumns}`,
        [name, email, passwordHash]
    );
    return result.rows[0];
};

const login = async (email, password) => {
    const result = await pool.query(
        `SELECT ${publicUserColumns}, password_hash
         FROM users
         WHERE lower(email) = $1
         LIMIT 1`,
        [email]
    );
    const user = result.rows[0];
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
        return null;
    }

    const { password_hash: passwordHash, ...publicUser } = user;
    return publicUser;
};

const getUserById = async (id) => {
    const result = await pool.query(
        `SELECT ${publicUserColumns} FROM users WHERE id = $1 LIMIT 1`,
        [id]
    );
    return result.rows[0] || null;
};

module.exports = { signup, login, getUserById };
