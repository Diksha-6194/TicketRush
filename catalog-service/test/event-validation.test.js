const test = require('node:test');
const assert = require('node:assert/strict');
const { validateEventInput } = require('../src/services/event-validation');

const validEvent = {
    title: 'Live concert',
    description: 'An evening of live music.',
    category: 'Concerts',
    venue: 'City Hall',
    city: 'Mumbai',
    event_date: '2027-03-15T19:00:00+05:30',
    price: 750.5,
    available_tickets: 300
};

test('validates required event fields and normalizes dates and text', () => {
    const result = validateEventInput({ ...validEvent, title: '  Live concert  ' });

    assert.deepEqual(result.errors, []);
    assert.equal(result.data.title, 'Live concert');
    assert.equal(result.data.event_date, '2027-03-15T13:30:00.000Z');
    assert.equal(result.data.poster_url, undefined);
});

test('rejects negative values, invalid dates, and unknown fields', () => {
    const result = validateEventInput({
        ...validEvent,
        event_date: '2027-02-31T19:00:00Z',
        price: -1,
        available_tickets: -2,
        unexpected: true
    });

    assert.equal(result.data, null);
    assert.equal(result.errors.length, 4);
});

test('validates partial updates and allows clearing an optional poster', () => {
    const result = validateEventInput({ poster_url: null }, { partial: true });

    assert.deepEqual(result.errors, []);
    assert.deepEqual(result.data, { poster_url: null });
});
