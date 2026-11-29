const jwt = require('jsonwebtoken');

const authenticate = (req, res, next) => {
    const authorization = req.get('authorization') || '';
    const [scheme, token] = authorization.split(' ');

    if (scheme !== 'Bearer' || !token) {
        return res.status(401).json({
            success: false,
            message: 'Authentication required'
        });
    }

    try {
        const payload = jwt.verify(token, process.env.JWT_SECRET, {
            issuer: 'ticketrush-auth',
            audience: 'ticketrush-api'
        });
        if (!payload || typeof payload.sub !== 'string') {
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
};

module.exports = authenticate;
