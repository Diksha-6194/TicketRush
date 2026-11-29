const permittedRoles = new Set(['admin', 'organizer']);

function authorizeEventWrites(req, res, next) {
    if (!req.auth || !permittedRoles.has(req.auth.role)) {
        return res.status(403).json({
            success: false,
            message: 'Administrator or organizer role required'
        });
    }

    return next();
}

module.exports = authorizeEventWrites;
