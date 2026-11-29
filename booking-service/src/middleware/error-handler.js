function errorHandler(error, req, res, next) {
    if (res.headersSent) return next(error);

    if (error instanceof BookingError) {
        return res.status(error.status).json({
            success: false,
            code: error.code,
            message: error.message
        });
    }
    if (error.type === 'entity.parse.failed') {
        return res.status(400).json({
            success: false,
            message: 'Request body must be valid JSON'
        });
    }
    if (error.type === 'entity.too.large') {
        return res.status(413).json({
            success: false,
            message: 'Request body is too large'
        });
    }

    console.error('Booking request failed:', error.message);
    return res.status(500).json({
        success: false,
        message: 'An unexpected error occurred'
    });
}

class BookingError extends Error {
    constructor(status, code, message) {
        super(message);
        this.name = 'BookingError';
        this.status = status;
        this.code = code;
    }
}

module.exports = { errorHandler, BookingError };
