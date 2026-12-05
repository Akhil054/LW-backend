import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { RequestHandler } from 'express';
import { pinoHttp } from 'pino-http';
import { API_PREFIX, API_ROUTES } from '../../constants/api.constants.js';
import { HTTP_STATUS } from '../../constants/http-status.constants.js';
import type { Logger } from '../helpers/logger.helper.js';

const REQUEST_ID_HEADER = 'x-request-id';
const SAFE_REQUEST_ID = /^[A-Za-z0-9._-]{1,64}$/;

/**
 * One log line per request: method, path, status, duration and a request id (echoed in the
 * X-Request-Id response header). Bodies, query strings, IPs and headers are deliberately left
 * out, so no personal data reaches the logs. Health checks are not logged.
 */
export const createRequestLogger = (logger: Logger): RequestHandler =>
  pinoHttp({
    logger,
    genReqId: (req: IncomingMessage, res: ServerResponse) => {
      const incoming = req.headers[REQUEST_ID_HEADER];
      const id =
        typeof incoming === 'string' && SAFE_REQUEST_ID.test(incoming) ? incoming : randomUUID();
      res.setHeader('X-Request-Id', id);
      return id;
    },
    autoLogging: { ignore: (req) => req.url === `${API_PREFIX}${API_ROUTES.HEALTH}` },
    customLogLevel: (_req, res, error) =>
      error || res.statusCode >= HTTP_STATUS.INTERNAL_SERVER_ERROR
        ? 'error'
        : res.statusCode >= HTTP_STATUS.BAD_REQUEST
          ? 'warn'
          : 'info',
    serializers: {
      req: (req: { id: string; method: string; url: string }) => ({
        id: req.id,
        method: req.method,
        path: req.url.split('?')[0],
      }),
      res: (res: { statusCode: number }) => ({ statusCode: res.statusCode }),
    },
    customSuccessMessage: () => 'request completed',
    customErrorMessage: () => 'request failed',
  }) as unknown as RequestHandler;
