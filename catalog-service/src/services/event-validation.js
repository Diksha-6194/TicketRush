const allowedFields = new Set([
    'title',
    'description',
    'category',
    'venue',
    'city',
    'event_date',
    'price',
    'available_tickets',
    'poster_url'
]);

const requiredFields = [
    'title',
    'description',
    'category',
    'venue',
    'city',
    'event_date',
    'price',
    'available_tickets'
];

function validateText(value, field, maxLength, errors) {
    if (typeof value !== 'string' || value.trim().length === 0 || value.trim().length > maxLength) {
        errors.push(`${field} must be a non-empty string of at most ${maxLength} characters`);
        return undefined;
    }
    return value.trim();
}

function validateEventDate(value, errors) {
    const isoDateTime = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,6})?)?(?:Z|[+-]\d{2}:\d{2})$/;
    if (typeof value !== 'string' || !isoDateTime.test(value) || !Number.isFinite(Date.parse(value))) {
        errors.push('event_date must be an ISO 8601 date-time with a timezone');
        return undefined;
    }
    const datePart = value.slice(0, 10);
    if (new Date(`${datePart}T00:00:00.000Z`).toISOString().slice(0, 10) !== datePart) {
        errors.push('event_date must contain a valid calendar date');
        return undefined;
    }
    return new Date(value).toISOString();
}

function validatePosterUrl(value, errors) {
    if (value === null || (typeof value === 'string' && value.trim() === '')) {
        return null;
    }
    if (typeof value !== 'string' || value.length > 2048) {
        errors.push('poster_url must be an HTTP(S) URL or null');
        return undefined;
    }

    try {
        const url = new URL(value);
        if (!['http:', 'https:'].includes(url.protocol)) {
            throw new Error('Unsupported protocol');
        }
        return url.toString();
    } catch (error) {
        errors.push('poster_url must be a valid HTTP(S) URL or null');
        return undefined;
    }
}

function validateEventInput(input, { partial = false } = {}) {
    const errors = [];
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
        return { data: null, errors: ['Request body must be a JSON object'] };
    }

    for (const field of Object.keys(input)) {
        if (!allowedFields.has(field)) {
            errors.push(`Unknown field: ${field}`);
        }
    }

    if (!partial) {
        for (const field of requiredFields) {
            if (!Object.hasOwn(input, field)) {
                errors.push(`${field} is required`);
            }
        }
    } else if (Object.keys(input).length === 0) {
        errors.push('At least one event field is required');
    }

    const data = {};
    for (const [field, value] of Object.entries(input)) {
        if (!allowedFields.has(field)) {
            continue;
        }
        switch (field) {
            case 'title':
                data.title = validateText(value, field, 200, errors);
                break;
            case 'description':
                data.description = validateText(value, field, 5000, errors);
                break;
            case 'category':
                data.category = validateText(value, field, 80, errors);
                break;
            case 'venue':
                data.venue = validateText(value, field, 200, errors);
                break;
            case 'city':
                data.city = validateText(value, field, 100, errors);
                break;
            case 'event_date':
                data.event_date = validateEventDate(value, errors);
                break;
            case 'price':
                if (
                    typeof value !== 'number' ||
                    !Number.isFinite(value) ||
                    value < 0 ||
                    value > 99999999.99 ||
                    Number(value.toFixed(2)) !== value
                ) {
                    errors.push('price must be a non-negative number with at most two decimal places');
                } else {
                    data.price = value;
                }
                break;
            case 'available_tickets':
                if (!Number.isSafeInteger(value) || value < 0 || value > 2147483647) {
                    errors.push('available_tickets must be a non-negative integer');
                } else {
                    data.available_tickets = value;
                }
                break;
            case 'poster_url':
                data.poster_url = validatePosterUrl(value, errors);
                break;
            default:
                break;
        }
    }

    return { data: errors.length === 0 ? data : null, errors };
}

module.exports = { validateEventInput };
