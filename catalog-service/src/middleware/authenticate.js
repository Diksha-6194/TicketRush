const jwt = require('jsonwebtoken');

function authenticate(req, res, next) {
    const authorization = req.get('authorization') || '';
    const match = authorization.match(/^Bearer\s+([^\s]+)$/i);
    if (!match) {
        return res.status(401).json({
            success: false,
            message: 'Authentication required'
        });
    }

    try {
        const payload = jwt.verify(match[1], process.env.JWT_SECRET, {
            algorithms: ['HS256'],
            issuer: 'ticketrush-auth',
            audience: 'ticketrush-api'
        });
        if (!payload || typeof payload.sub !== 'string') {
            throw new Error('Invalid token subject');
        }

        req.auth = {
            userId: payload.sub,
            role: typeof payload.role === 'string' ? payload.role : undefined
        };
        return next();
    } catch (error) {
        return res.status(401).json({
            success: false,
            message: 'Invalid or expired token'
        });
    }
}

module.exports = authenticate;
