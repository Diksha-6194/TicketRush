const { createProxyMiddleware } = require('http-proxy-middleware');

function createServiceProxy({ pathFilter, target, serviceName }) {
    return createProxyMiddleware({
        pathFilter,
        target,
        changeOrigin: true,
        proxyTimeout: 5000,
        timeout: 10000,
        on: {
            error(error, req, res) {
                console.error(`${serviceName} proxy error:`, error.message);
                if (!res.headersSent) {
                    res.writeHead(503, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify({
                        success: false,
                        message: `${serviceName} is currently unavailable`
                    }));
                }
            }
        }
    });
}

module.exports = createServiceProxy;
