import { randomUUID } from 'node:crypto';
import { pinoHttp } from 'pino-http';
import { API_PREFIX, API_ROUTES } from '../constants/apiConstants.js';
const REQUEST_ID_HEADER = 'x-request-id';
const SAFE_REQUEST_ID = /^[A-Za-z0-9._-]{1,64}$/;
/**
 * One log line per request: method, path, status, duration and a request id (echoed in the
 * X-Request-Id response header). Bodies, query strings, IPs and headers are deliberately left
 * out, so no personal data reaches the logs. Health checks are not logged.
 */
export const createRequestLogger = (logger) => pinoHttp({
    logger,
    genReqId: (req, res) => {
        const incoming = req.headers[REQUEST_ID_HEADER];
        const id = typeof incoming === 'string' && SAFE_REQUEST_ID.test(incoming) ? incoming : randomUUID();
        res.setHeader('X-Request-Id', id);
        return id;
    },
    autoLogging: { ignore: (req) => req.url === `${API_PREFIX}${API_ROUTES.HEALTH}` },
    customLogLevel: (_req, res, error) => error || res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info',
    serializers: {
        req: (req) => ({
            id: req.id,
            method: req.method,
            path: req.url.split('?')[0],
        }),
        res: (res) => ({ statusCode: res.statusCode }),
    },
    customSuccessMessage: () => 'request completed',
    customErrorMessage: () => 'request failed',
});
//# sourceMappingURL=requestLogger.js.map