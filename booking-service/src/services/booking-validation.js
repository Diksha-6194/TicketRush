const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const allowedFields = new Set(['event_id', 'quantity']);

function isUuid(value) {
    return typeof value === 'string' && uuidPattern.test(value);
}

function validateCreateBooking(body) {
    const errors = [];
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
        return { data: null, errors: ['Request body must be a JSON object'] };
    }

    for (const field of Object.keys(body)) {
        if (!allowedFields.has(field)) errors.push(`Unknown field: ${field}`);
    }
    if (!isUuid(body.event_id)) errors.push('event_id must be a valid UUID');
    if (!Number.isSafeInteger(body.quantity) || body.quantity < 1 || body.quantity > 2147483647) {
        errors.push('quantity must be a positive integer');
    }

    return {
        data: errors.length === 0
            ? { eventId: body.event_id, quantity: body.quantity }
            : null,
        errors
    };
}

function validateIdempotencyKey(value) {
    if (value === undefined) return { value: null };
    if (typeof value !== 'string' || value.length > 128 || !/^[\x21-\x7e]+$/.test(value)) {
        return { error: 'Idempotency-Key must contain 1 to 128 visible ASCII characters' };
    }
    return { value };
}

module.exports = { isUuid, validateCreateBooking, validateIdempotencyKey };
