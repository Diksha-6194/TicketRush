const eventService = require('../services/event.service');
const { validateEventInput } = require('../services/event-validation');

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function parseIntegerQuery(value, name, defaultValue, maximum) {
    if (value === undefined) return { value: defaultValue };
    if (typeof value !== 'string' || !/^\d+$/.test(value)) {
        return { error: `${name} must be a positive integer` };
    }
    const parsed = Number(value);
    if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > maximum) {
        return { error: `${name} must be between 1 and ${maximum}` };
    }
    return { value: parsed };
}

function validateId(id) {
    return uuidPattern.test(id);
}

async function list(req, res, next) {
    const page = parseIntegerQuery(req.query.page, 'page', 1, 1000000);
    const limit = parseIntegerQuery(req.query.limit, 'limit', 20, 100);
    const sort = req.query.sort === undefined ? 'event_date' : req.query.sort;
    const order = req.query.order === undefined ? 'asc' : req.query.order;
    if (page.error || limit.error || sort !== 'event_date' || !['asc', 'desc'].includes(order)) {
        return res.status(400).json({
            success: false,
            message: page.error || limit.error || (sort !== 'event_date'
                ? 'sort must be event_date'
                : 'order must be asc or desc')
        });
    }

    const filters = {};
    for (const [name, maxLength] of [['category', 80], ['city', 100], ['search', 100]]) {
        const value = req.query[name];
        if (value === undefined) continue;
        if (typeof value !== 'string' || value.trim().length === 0 || value.trim().length > maxLength) {
            return res.status(400).json({
                success: false,
                message: `${name} must be a non-empty value of at most ${maxLength} characters`
            });
        }
        filters[name] = value.trim();
    }

    try {
        const result = await eventService.listEvents({
            page: page.value,
            limit: limit.value,
            order,
            ...filters
        });
        return res.status(200).json({ success: true, ...result });
    } catch (error) {
        return next(error);
    }
}

async function getById(req, res, next) {
    if (!validateId(req.params.id)) {
        return res.status(400).json({ success: false, message: 'Event ID must be a valid UUID' });
    }
    try {
        const event = await eventService.getEventById(req.params.id);
        if (!event) {
            return res.status(404).json({ success: false, message: 'Event not found' });
        }
        return res.status(200).json({ success: true, event });
    } catch (error) {
        return next(error);
    }
}

async function create(req, res, next) {
    const { data, errors } = validateEventInput(req.body);
    if (errors.length > 0) {
        return res.status(400).json({ success: false, message: 'Invalid event data', errors });
    }
    try {
        const event = await eventService.createEvent(data);
        return res.status(201).json({ success: true, event });
    } catch (error) {
        return next(error);
    }
}

async function update(req, res, next) {
    if (!validateId(req.params.id)) {
        return res.status(400).json({ success: false, message: 'Event ID must be a valid UUID' });
    }
    const { data, errors } = validateEventInput(req.body, { partial: true });
    if (errors.length > 0) {
        return res.status(400).json({ success: false, message: 'Invalid event data', errors });
    }
    try {
        const event = await eventService.updateEvent(req.params.id, data);
        if (!event) {
            return res.status(404).json({ success: false, message: 'Event not found' });
        }
        return res.status(200).json({ success: true, event });
    } catch (error) {
        return next(error);
    }
}

async function remove(req, res, next) {
    if (!validateId(req.params.id)) {
        return res.status(400).json({ success: false, message: 'Event ID must be a valid UUID' });
    }
    try {
        const deleted = await eventService.deleteEvent(req.params.id);
        if (!deleted) {
            return res.status(404).json({ success: false, message: 'Event not found' });
        }
        return res.status(204).end();
    } catch (error) {
        return next(error);
    }
}

module.exports = { list, getById, create, update, remove };
