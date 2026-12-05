import cors from 'cors';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { API_MESSAGES } from '../../constants/messages.constants.js';
import { HTTP_STATUS } from '../../constants/http-status.constants.js';
import { sendError } from '../helpers/api-response.helper.js';
/**
 * CORS: only the website's own origins may call the API from a browser. Requests without an
 * Origin header (curl, server-to-server, health checks) are unaffected; CORS is a browser rule.
 */
export const createCors = (allowedOrigins) => cors({
    origin: (origin, callback) => callback(null, !origin || allowedOrigins.includes(origin)),
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Accept'],
    maxAge: 600,
});
/** Security headers suited to a JSON API (no HTML is served). */
export const securityHeaders = helmet({
    contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
    // The website on another origin reads our JSON through CORS; CORP must not block it.
    crossOriginResourcePolicy: { policy: 'cross-origin' },
});
/**
 * Per-client limit for one endpoint (contract §6). Each endpoint gets its own counter. Counts
 * live in memory, which is right for a single API instance; several instances would need a
 * shared store such as Redis.
 */
export const createRateLimit = ({ windowMinutes, max }, logger, kind, { keyGenerator, message = API_MESSAGES.RATE_LIMITED, onlyFailures = false } = {}) => rateLimit({
    windowMs: windowMinutes * 60_000,
    limit: max,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skipSuccessfulRequests: onlyFailures,
    ...(keyGenerator ? { keyGenerator } : {}),
    handler: ((req, res, _next, options) => {
        const resetTime = req.rateLimit
            ?.resetTime;
        const retryAfterSeconds = resetTime
            ? Math.max(1, Math.ceil((resetTime.getTime() - Date.now()) / 1000))
            : Math.ceil(options.windowMs / 1000);
        logger.warn({ kind }, 'rate limit exceeded');
        res.setHeader('Retry-After', String(retryAfterSeconds));
        sendError(res, HTTP_STATUS.TOO_MANY_REQUESTS, message);
    }),
});
//# sourceMappingURL=security.middleware.js.map