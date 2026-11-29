const jwt = require('jsonwebtoken');

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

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
        if (!payload || typeof payload.sub !== 'string' || !uuidPattern.test(payload.sub)) {
            throw new Error('Invalid token subject');
        }

        req.auth = { userId: payload.sub };
        return next();
    } catch (error) {
        return res.status(401).json({
            success: false,
            message: 'Invalid or expired token'
        });
    }
}

module.exports = authenticate;
