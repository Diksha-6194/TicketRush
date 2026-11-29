const pool = require('../config/db');
const { BookingError } = require('../middleware/error-handler');

const bookingDetailsSql = `
    SELECT b.id, b.event_id, e.title AS event_title, e.venue, e.city, e.event_date,
           b.quantity, b.total_amount, b.status, b.created_at, b.updated_at
    FROM bookings b
    LEFT JOIN events e ON e.id = b.event_id
`;

async function getBookingDetails(queryable, bookingId, userId) {
    const result = await queryable.query(
        `${bookingDetailsSql} WHERE b.id = $1 AND b.user_id = $2`,
        [bookingId, userId]
    );
    return result.rows[0] || null;
}

async function getBookingForUser(bookingId, userId) {
    return getBookingDetails(pool, bookingId, userId);
}

async function listBookingsForUser(userId) {
    const result = await pool.query(
        `${bookingDetailsSql} WHERE b.user_id = $1 ORDER BY b.created_at DESC, b.id`,
        [userId]
    );
    return result.rows;
}

function sameRequest(existing, eventId, quantity) {
    return existing.event_id === eventId && existing.quantity === quantity;
}

async function getIdempotentBooking(queryable, userId, key) {
    const result = await queryable.query(
        `SELECT id, event_id, quantity FROM bookings
         WHERE user_id = $1 AND idempotency_key = $2`,
        [userId, key]
    );
    return result.rows[0] || null;
}

async function createBooking({ userId, eventId, quantity, idempotencyKey }) {
    const client = await pool.connect();
    let transactionOpen = false;
    try {
        await client.query('BEGIN');
        transactionOpen = true;

        if (idempotencyKey) {
            await client.query(
                'SELECT pg_advisory_xact_lock(hashtext($1), hashtext($2))',
                [userId, idempotencyKey]
            );
            const existing = await getIdempotentBooking(client, userId, idempotencyKey);
            if (existing) {
                if (!sameRequest(existing, eventId, quantity)) {
                    throw new BookingError(409, 'IDEMPOTENCY_KEY_REUSED', 'Idempotency-Key was already used for a different request');
                }
                const booking = await getBookingDetails(client, existing.id, userId);
                await client.query('COMMIT');
                transactionOpen = false;
                return { booking, replayed: true };
            }
        }

        const reservation = await client.query(
            `UPDATE events
             SET available_tickets = available_tickets - $2, updated_at = NOW()
             WHERE id = $1
               AND event_date >= NOW()
               AND available_tickets >= $2
             RETURNING price`,
            [eventId, quantity]
        );

        if (reservation.rowCount === 0) {
            const event = await client.query(
                'SELECT event_date, event_date < NOW() AS is_past, available_tickets FROM events WHERE id = $1',
                [eventId]
            );
            if (event.rowCount === 0) {
                throw new BookingError(404, 'EVENT_NOT_FOUND', 'Event not found');
            }
            if (event.rows[0].is_past) {
                throw new BookingError(409, 'EVENT_ALREADY_STARTED', 'Bookings are not available for past events');
            }
            throw new BookingError(409, 'INSUFFICIENT_TICKETS', 'Not enough tickets are available');
        }

        const inserted = await client.query(
            `INSERT INTO bookings (user_id, event_id, quantity, total_amount, status, idempotency_key)
             VALUES ($1, $2, $3, ($4::numeric * $6::numeric), 'PENDING', $5)
             ON CONFLICT (user_id, idempotency_key) DO NOTHING
             RETURNING id`,
            [userId, eventId, quantity, reservation.rows[0].price, idempotencyKey, quantity]
        );

        if (inserted.rowCount === 0) {
            await client.query('ROLLBACK');
            transactionOpen = false;
            const existing = await getIdempotentBooking(pool, userId, idempotencyKey);
            if (!existing) {
                throw new BookingError(409, 'IDEMPOTENCY_CONFLICT', 'Booking could not be safely retried');
            }
            if (!sameRequest(existing, eventId, quantity)) {
                throw new BookingError(409, 'IDEMPOTENCY_KEY_REUSED', 'Idempotency-Key was already used for a different request');
            }
            return {
                booking: await getBookingDetails(pool, existing.id, userId),
                replayed: true
            };
        }

        const booking = await getBookingDetails(client, inserted.rows[0].id, userId);
        await client.query('COMMIT');
        transactionOpen = false;
        return { booking, replayed: false };
    } catch (error) {
        if (transactionOpen) await client.query('ROLLBACK');
        throw error;
    } finally {
        client.release();
    }
}

async function cancelBooking({ bookingId, userId }) {
    const client = await pool.connect();
    let transactionOpen = false;
    try {
        await client.query('BEGIN');
        transactionOpen = true;
        const selected = await client.query(
            `SELECT id, event_id, quantity, status
             FROM bookings
             WHERE id = $1 AND user_id = $2
             FOR UPDATE`,
            [bookingId, userId]
        );

        if (selected.rowCount === 0) {
            throw new BookingError(404, 'BOOKING_NOT_FOUND', 'Booking not found');
        }
        const booking = selected.rows[0];
        if (booking.status !== 'PENDING') {
            throw new BookingError(409, 'BOOKING_NOT_CANCELLABLE', 'Only pending bookings can be cancelled');
        }

        const restored = await client.query(
            `UPDATE events
             SET available_tickets = available_tickets + $2, updated_at = NOW()
             WHERE id = $1
             RETURNING id`,
            [booking.event_id, booking.quantity]
        );
        if (restored.rowCount === 0) {
            throw new BookingError(409, 'EVENT_NOT_FOUND', 'The event no longer exists; inventory could not be restored');
        }

        const updated = await client.query(
            `UPDATE bookings
             SET status = 'CANCELLED', updated_at = NOW()
             WHERE id = $1 AND user_id = $2 AND status = 'PENDING'
             RETURNING id`,
            [bookingId, userId]
        );
        if (updated.rowCount === 0) {
            throw new BookingError(409, 'BOOKING_NOT_CANCELLABLE', 'Booking is no longer pending');
        }

        const details = await getBookingDetails(client, bookingId, userId);
        await client.query('COMMIT');
        transactionOpen = false;
        return details;
    } catch (error) {
        if (transactionOpen) await client.query('ROLLBACK');
        throw error;
    } finally {
        client.release();
    }
}

module.exports = {
    createBooking,
    listBookingsForUser,
    getBookingForUser,
    cancelBooking
};
