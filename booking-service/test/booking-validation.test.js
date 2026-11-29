const test = require('node:test');
const assert = require('node:assert/strict');
const {
    isUuid,
    validateCreateBooking,
    validateIdempotencyKey
} = require('../src/services/booking-validation');

const eventId = '10000000-0000-4000-8000-000000000001';

test('validates booking IDs and positive integer quantities', () => {
    assert.equal(isUuid(eventId), true);
    assert.equal(isUuid('not-a-uuid'), false);
    assert.deepEqual(validateCreateBooking({ event_id: eventId, quantity: 2 }), {
        data: { eventId, quantity: 2 },
        errors: []
    });
    assert.equal(validateCreateBooking({ event_id: eventId, quantity: 0 }).data, null);
});

test('rejects unknown booking fields and non-integer quantities', () => {
    const result = validateCreateBooking({
        event_id: eventId,
        quantity: 1.5,
        user_id: '20000000-0000-4000-8000-000000000002'
    });
    assert.equal(result.data, null);
    assert.equal(result.errors.length, 2);
});

test('validates optional idempotency keys', () => {
    assert.deepEqual(validateIdempotencyKey(undefined), { value: null });
    assert.deepEqual(validateIdempotencyKey('request-123'), { value: 'request-123' });
    assert.ok(validateIdempotencyKey('bad key').error);
    assert.ok(validateIdempotencyKey('x'.repeat(129)).error);
});
