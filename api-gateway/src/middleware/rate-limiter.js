function createRateLimiter({ windowMs, maxRequests }) {
    if (!Number.isSafeInteger(maxRequests) || maxRequests < 1) {
        throw new Error('RATE_LIMIT_MAX must be a positive integer');
    }

    const clients = new Map();
    let requestCount = 0;

    return (req, res, next) => {
        if (req.path === '/health') {
            return next();
        }

        const now = Date.now();
        const clientId = req.ip;
        let client = clients.get(clientId);

        if (!client || now >= client.resetAt) {
            client = { count: 0, resetAt: now + windowMs };
            clients.set(clientId, client);
        }

        client.count += 1;
        requestCount += 1;
        if (requestCount % 100 === 0) {
            for (const [id, entry] of clients) {
                if (now >= entry.resetAt) {
                    clients.delete(id);
                }
            }
        }

        if (client.count > maxRequests) {
            res.set('Retry-After', String(Math.ceil((client.resetAt - now) / 1000)));
            return res.status(429).json({
                success: false,
                message: 'Too many requests; try again later'
            });
        }

        return next();
    };
}

module.exports = createRateLimiter;
