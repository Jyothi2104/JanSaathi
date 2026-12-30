const DEFAULT_WINDOW_MS = 15 * 60 * 1000;

function securityHeaders(req, res, next) {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("X-XSS-Protection", "0");
    res.setHeader("Permissions-Policy", "camera=(), geolocation=()");
    if (process.env.NODE_ENV === "production") {
        res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
    }
    next();
}

function createRateLimiter({ windowMs = DEFAULT_WINDOW_MS, max = 60, message = "Too many requests. Please try again later.", keyPrefix = "global" } = {}) {
    const hits = new Map();

    // Periodic cleanup to avoid unbounded memory growth
    const cleanup = setInterval(() => {
        const now = Date.now();
        for (const [key, entry] of hits.entries()) {
            if (entry.resetAt <= now) {
                hits.delete(key);
            }
        }
    }, Math.min(windowMs, 5 * 60 * 1000));
    if (cleanup.unref) cleanup.unref();

    return (req, res, next) => {
        const now = Date.now();
        const ip = req.ip || req.socket?.remoteAddress || "unknown";
        const key = `${keyPrefix}:${ip}`;
        let entry = hits.get(key);

        if (!entry || entry.resetAt <= now) {
            entry = { count: 0, resetAt: now + windowMs };
            hits.set(key, entry);
        }

        entry.count += 1;

        const remaining = Math.max(0, max - entry.count);
        res.setHeader("X-RateLimit-Limit", String(max));
        res.setHeader("X-RateLimit-Remaining", String(remaining));
        res.setHeader("X-RateLimit-Reset", String(Math.ceil(entry.resetAt / 1000)));

        if (entry.count > max) {
            const retryAfterSec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
            res.setHeader("Retry-After", String(retryAfterSec));
            return res.status(429).json({
                message,
                retryAfterSeconds: retryAfterSec
            });
        }

        next();
    };
}

module.exports = {
    securityHeaders,
    createRateLimiter
};
