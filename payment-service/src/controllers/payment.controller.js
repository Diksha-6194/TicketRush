const paymentService = require('../services/payment.service');
const {
    isUuid,
    validateSimulationRequest,
    validateIdempotencyKey
} = require('../services/payment-validation');

async function simulate(req, res, next) {
    const { data, errors } = validateSimulationRequest(req.body);
    const key = validateIdempotencyKey(req.get('Idempotency-Key'));
    if (errors.length > 0 || key.error) {
        return res.status(400).json({
            success: false,
            message: 'Invalid simulated payment request',
            errors: [...errors, ...(key.error ? [key.error] : [])]
        });
    }

    try {
        const result = await paymentService.simulatePayment({
            userId: req.auth.userId,
            ...data,
            idempotencyKey: key.value
        });
        return res.status(result.replayed ? 200 : 201).json({
            success: true,
            ...result,
            simulation: true
        });
    } catch (error) {
        return next(error);
    }
}

async function listMine(req, res, next) {
    try {
        const payments = await paymentService.listPaymentsForUser(req.auth.userId);
        return res.status(200).json({ success: true, payments });
    } catch (error) {
        return next(error);
    }
}

async function getByBookingId(req, res, next) {
    if (!isUuid(req.params.bookingId)) {
        return res.status(400).json({ success: false, message: 'Booking ID must be a valid UUID' });
    }

    try {
        const result = await paymentService.getPaymentForBooking(req.params.bookingId, req.auth.userId);
        if (!result) {
            return res.status(404).json({ success: false, message: 'Booking not found' });
        }
        return res.status(200).json({ success: true, ...result });
    } catch (error) {
        return next(error);
    }
}

module.exports = { simulate, listMine, getByBookingId };
