const { randomUUID } = require('node:crypto');
const pool = require('../config/db');
const { PaymentError } = require('../middleware/error-handler');

const paymentColumns = `
    id, booking_id, user_id, amount, status, payment_method,
    transaction_reference, created_at, updated_at
`;

async function getPaymentByIdempotencyKey(queryable, userId, key) {
    const result = await queryable.query(
        `SELECT ${paymentColumns} FROM payments
         WHERE user_id = $1 AND idempotency_key = $2`,
        [userId, key]
    );
    return result.rows[0] || null;
}

function formatBookingPaymentRow(row) {
    return {
        booking: {
            id: row.booking_id,
            status: row.booking_status,
            total_amount: row.booking_amount
        },
        payment: row.payment_id ? {
            id: row.payment_id,
            booking_id: row.booking_id,
            amount: row.payment_amount,
            status: row.payment_status,
            payment_method: row.payment_method,
            transaction_reference: row.transaction_reference,
            created_at: row.payment_created_at,
            updated_at: row.payment_updated_at
        } : null
    };
}

const bookingWithLatestPaymentSql = `
    SELECT b.id AS booking_id, b.status AS booking_status, b.total_amount AS booking_amount,
           p.id AS payment_id, p.amount AS payment_amount, p.status AS payment_status,
           p.payment_method, p.transaction_reference, p.created_at AS payment_created_at,
           p.updated_at AS payment_updated_at
    FROM bookings b
    LEFT JOIN LATERAL (
        SELECT id, amount, status, payment_method, transaction_reference, created_at, updated_at
        FROM payments
        WHERE booking_id = b.id AND user_id = b.user_id
        ORDER BY created_at DESC, id DESC
        LIMIT 1
    ) p ON TRUE
`;

async function getBookingWithLatestPayment(queryable, bookingId, userId) {
    const result = await queryable.query(
        `${bookingWithLatestPaymentSql} WHERE b.id = $1 AND b.user_id = $2`,
        [bookingId, userId]
    );
    return result.rows[0] ? formatBookingPaymentRow(result.rows[0]) : null;
}

function formatIdempotentResult(payment, booking) {
    return {
        payment,
        booking: {
            id: booking.id,
            status: booking.status,
            total_amount: booking.total_amount
        },
        replayed: true
    };
}

async function simulatePayment({ userId, bookingId, outcome, idempotencyKey }) {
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
            const existing = await getPaymentByIdempotencyKey(client, userId, idempotencyKey);
            if (existing) {
                if (existing.booking_id !== bookingId || existing.status !== outcome) {
                    throw new PaymentError(
                        409,
                        'IDEMPOTENCY_KEY_REUSED',
                        'Idempotency-Key was already used for a different payment request'
                    );
                }
                const current = await client.query(
                    'SELECT id, status, total_amount FROM bookings WHERE id = $1 AND user_id = $2',
                    [bookingId, userId]
                );
                if (current.rowCount === 0) {
                    throw new PaymentError(404, 'BOOKING_NOT_FOUND', 'Booking not found');
                }
                await client.query('COMMIT');
                transactionOpen = false;
                return formatIdempotentResult(existing, current.rows[0]);
            }
        }

        const bookingResult = await client.query(
            `SELECT id, user_id, total_amount, status
             FROM bookings
             WHERE id = $1 AND user_id = $2
             FOR UPDATE`,
            [bookingId, userId]
        );
        if (bookingResult.rowCount === 0) {
            throw new PaymentError(404, 'BOOKING_NOT_FOUND', 'Booking not found');
        }

        const booking = bookingResult.rows[0];
        if (booking.status === 'CANCELLED') {
            throw new PaymentError(409, 'BOOKING_CANCELLED', 'Cancelled bookings cannot be paid');
        }
        if (booking.status !== 'PENDING') {
            throw new PaymentError(409, 'BOOKING_NOT_PAYABLE', 'Only pending bookings can be paid');
        }

        if (outcome === 'SUCCESS') {
            const confirmed = await client.query(
                `UPDATE bookings
                 SET status = 'CONFIRMED', updated_at = NOW()
                 WHERE id = $1 AND user_id = $2 AND status = 'PENDING'
                 RETURNING id`,
                [bookingId, userId]
            );
            if (confirmed.rowCount !== 1) {
                throw new PaymentError(409, 'BOOKING_NOT_PAYABLE', 'Booking is no longer pending');
            }
        }

        const inserted = await client.query(
            `INSERT INTO payments
                (booking_id, user_id, amount, status, payment_method, transaction_reference, idempotency_key)
             VALUES ($1, $2, $3, $4, 'DEMO_SIMULATED', $5, $6)
             ON CONFLICT (user_id, idempotency_key) DO NOTHING
             RETURNING ${paymentColumns}`,
            [
                bookingId,
                userId,
                booking.total_amount,
                outcome,
                `SIM-${randomUUID()}`,
                idempotencyKey
            ]
        );

        if (inserted.rowCount === 0) {
            await client.query('ROLLBACK');
            transactionOpen = false;
            const existing = await getPaymentByIdempotencyKey(pool, userId, idempotencyKey);
            if (!existing) {
                throw new PaymentError(409, 'IDEMPOTENCY_CONFLICT', 'Payment could not be safely retried');
            }
            if (existing.booking_id !== bookingId || existing.status !== outcome) {
                throw new PaymentError(
                    409,
                    'IDEMPOTENCY_KEY_REUSED',
                    'Idempotency-Key was already used for a different payment request'
                );
            }
            const current = await pool.query(
                'SELECT id, status, total_amount FROM bookings WHERE id = $1 AND user_id = $2',
                [bookingId, userId]
            );
            if (current.rowCount === 0) {
                throw new PaymentError(404, 'BOOKING_NOT_FOUND', 'Booking not found');
            }
            return formatIdempotentResult(existing, current.rows[0]);
        }

        const finalStatus = outcome === 'SUCCESS' ? 'CONFIRMED' : 'PENDING';
        const result = {
            payment: inserted.rows[0],
            booking: {
                id: booking.id,
                status: finalStatus,
                total_amount: booking.total_amount
            },
            replayed: false
        };
        await client.query('COMMIT');
        transactionOpen = false;
        return result;
    } catch (error) {
        if (transactionOpen) await client.query('ROLLBACK');
        throw error;
    } finally {
        client.release();
    }
}

async function getPaymentForBooking(bookingId, userId) {
    return getBookingWithLatestPayment(pool, bookingId, userId);
}

async function listPaymentsForUser(userId) {
    const result = await pool.query(
        `${bookingWithLatestPaymentSql}
         WHERE b.user_id = $1
         ORDER BY b.created_at DESC, b.id`,
        [userId]
    );

    return result.rows.map((row) => {
        const { booking, payment } = formatBookingPaymentRow(row);
        return {
            booking_id: booking.id,
            booking_status: booking.status,
            payment
        };
    });
}

module.exports = {
    simulatePayment,
    getPaymentForBooking,
    listPaymentsForUser
};
