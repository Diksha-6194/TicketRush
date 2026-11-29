const pool = require('../config/db');

const eventColumns = [
    'title',
    'description',
    'category',
    'venue',
    'city',
    'event_date',
    'price',
    'available_tickets',
    'poster_url'
];

async function listEvents({ page, limit, category, city, search, order }) {
    const conditions = [];
    const values = [];
    const addCondition = (sql, value) => {
        values.push(value);
        conditions.push(sql.replace('?', `$${values.length}`));
    };

    if (category) addCondition('lower(category) = lower(?)', category);
    if (city) addCondition('lower(city) = lower(?)', city);
    if (search) addCondition('title ILIKE ?', `%${search}%`);

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const countResult = await pool.query(
        `SELECT COUNT(*)::int AS total FROM events ${where}`,
        values
    );
    const total = countResult.rows[0].total;
    const offset = (page - 1) * limit;
    const resultValues = [...values, limit, offset];
    const result = await pool.query(
        `SELECT id, title, description, category, venue, city, event_date, price,
                available_tickets, poster_url, created_at, updated_at
         FROM events
         ${where}
         ORDER BY event_date ${order.toUpperCase()}, id ASC
         LIMIT $${resultValues.length - 1} OFFSET $${resultValues.length}`,
        resultValues
    );

    return {
        events: result.rows,
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit)
        }
    };
}

async function getEventById(id) {
    const result = await pool.query(
        `SELECT id, title, description, category, venue, city, event_date, price,
                available_tickets, poster_url, created_at, updated_at
         FROM events WHERE id = $1`,
        [id]
    );
    return result.rows[0] || null;
}

async function createEvent(event) {
    const values = eventColumns.map((column) =>
        Object.hasOwn(event, column) ? event[column] : null
    );
    const placeholders = values.map((_, index) => `$${index + 1}`);
    const result = await pool.query(
        `INSERT INTO events (${eventColumns.join(', ')})
         VALUES (${placeholders.join(', ')})
         RETURNING id, title, description, category, venue, city, event_date, price,
                   available_tickets, poster_url, created_at, updated_at`,
        values
    );
    return result.rows[0];
}

async function updateEvent(id, event) {
    const fields = Object.keys(event);
    const values = fields.map((field) => event[field]);
    const assignments = fields.map((field, index) => `${field} = $${index + 1}`);
    values.push(id);
    const result = await pool.query(
        `UPDATE events
         SET ${assignments.join(', ')}, updated_at = NOW()
         WHERE id = $${values.length}
         RETURNING id, title, description, category, venue, city, event_date, price,
                   available_tickets, poster_url, created_at, updated_at`,
        values
    );
    return result.rows[0] || null;
}

async function deleteEvent(id) {
    const result = await pool.query('DELETE FROM events WHERE id = $1 RETURNING id', [id]);
    return result.rowCount > 0;
}

module.exports = { listEvents, getEventById, createEvent, updateEvent, deleteEvent };
