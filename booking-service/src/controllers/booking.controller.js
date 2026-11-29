const bookingService = require('../services/booking.service');
const { isUuid, validateCreateBooking, validateIdempotencyKey } = require('../services/booking-validation');

async function create(req, res, next) {
    const { data, errors } = validateCreateBooking(req.body);
    const key = validateIdempotencyKey(req.get('Idempotency-Key'));
    if (errors.length > 0 || key.error) {
        return res.status(400).json({
            success: false,
            message: 'Invalid booking request',
            errors: [...errors, ...(key.error ? [key.error] : [])]
        });
    }

    try {
        const result = await bookingService.createBooking({
            userId: req.auth.userId,
            ...data,
            idempotencyKey: key.value
        });
        return res.status(result.replayed ? 200 : 201).json({
            success: true,
            booking: result.booking,
            ...(result.replayed && { replayed: true })
        });
    } catch (error) {
        return next(error);
    }
}

async function listMine(req, res, next) {
    try {
        const bookings = await bookingService.listBookingsForUser(req.auth.userId);
        return res.status(200).json({ success: true, bookings });
    } catch (error) {
        return next(error);
    }
}

async function getById(req, res, next) {
    if (!isUuid(req.params.id)) {
        return res.status(400).json({ success: false, message: 'Booking ID must be a valid UUID' });
    }
    try {
        const booking = await bookingService.getBookingForUser(req.params.id, req.auth.userId);
        if (!booking) {
            return res.status(404).json({ success: false, message: 'Booking not found' });
        }
        return res.status(200).json({ success: true, booking });
    } catch (error) {
        return next(error);
    }
}

async function cancel(req, res, next) {
    if (!isUuid(req.params.id)) {
        return res.status(400).json({ success: false, message: 'Booking ID must be a valid UUID' });
    }
    try {
        const booking = await bookingService.cancelBooking({
            bookingId: req.params.id,
            userId: req.auth.userId
        });
        return res.status(200).json({ success: true, booking });
    } catch (error) {
        return next(error);
    }
}

module.exports = { create, listMine, getById, cancel };
