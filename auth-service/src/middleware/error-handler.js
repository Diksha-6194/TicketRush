const errorHandler = (error, req, res, next) => {
    if (res.headersSent) {
        return next(error);
    }

    if (error.code === '23505' || error.code === 'EMAIL_ALREADY_REGISTERED') {
        return res.status(409).json({
            success: false,
            message: 'Email already registered'
        });
    }

    const statusCode = error.statusCode || error.status;
    if (statusCode === 400) {
        return res.status(400).json({
            success: false,
            message: 'Invalid request body'
        });
    }
    if (statusCode === 413) {
        return res.status(413).json({
            success: false,
            message: 'Request body is too large'
        });
    }

    console.error('Auth request failed:', error.message);
    return res.status(500).json({
        success: false,
        message: 'Internal server error'
    });
};

module.exports = errorHandler;
