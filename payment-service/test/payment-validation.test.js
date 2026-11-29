const test = require('node:test');
const assert = require('node:assert/strict');
const {
    isUuid,
    validateSimulationRequest,
    validateIdempotencyKey
} = require('../src/services/payment-validation');

const bookingId = '10000000-0000-4000-8000-000000000001';

test('validates demo payment inputs and outcomes', () => {
    assert.equal(isUuid(bookingId), true);
    assert.deepEqual(validateSimulationRequest({
        booking_id: bookingId,
        outcome: 'SUCCESS'
    }), {
        data: { bookingId, outcome: 'SUCCESS' },
        errors: []
    });
    assert.ok(validateSimulationRequest({
        booking_id: bookingId,
        outcome: 'FAILED'
    }).data);
});

test('rejects invalid booking IDs, outcomes, amounts, and extra fields', () => {
    const result = validateSimulationRequest({
        booking_id: 'not-a-uuid',
        outcome: 'REFUND',
        amount: 0.01
    });
    assert.equal(result.data, null);
    assert.equal(result.errors.length, 3);
});

test('validates optional payment idempotency keys', () => {
    assert.deepEqual(validateIdempotencyKey(undefined), { value: null });
    assert.deepEqual(validateIdempotencyKey('payment-001'), { value: 'payment-001' });
    assert.ok(validateIdempotencyKey('invalid key').error);
    assert.ok(validateIdempotencyKey('x'.repeat(129)).error);
});
