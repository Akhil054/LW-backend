import cors from 'cors';
import type { RequestHandler } from 'express';
import { rateLimit, type Options } from 'express-rate-limit';
import helmet from 'helmet';
import { API_MESSAGES } from '../../constants/messages.constants.js';
import { HTTP_STATUS } from '../../constants/http-status.constants.js';
import type { Logger } from '../helpers/logger.helper.js';
import { sendError } from '../helpers/api-response.helper.js';

/**
 * CORS: only the website's own origins may call the API from a browser. Requests without an
 * Origin header (curl, server-to-server, health checks) are unaffected; CORS is a browser rule.
 */
export const createCors = (allowedOrigins: readonly string[]): RequestHandler =>
  cors({
    origin: (origin, callback) => callback(null, !origin || allowedOrigins.includes(origin)),
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Accept'],
    maxAge: 600,
  });

/** Security headers suited to a JSON API (no HTML is served). */
export const securityHeaders: RequestHandler = helmet({
  contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
  // The website on another origin reads our JSON through CORS; CORP must not block it.
  crossOriginResourcePolicy: { policy: 'cross-origin' },
});

export interface RateLimitSettings {
  windowMinutes: number;
  max: number;
}

interface RateLimitOptions {
  /** Defaults to the client IP. */
  keyGenerator?: Options['keyGenerator'];
  message?: string;
  /** Count only failed requests (status >= 400), e.g. wrong passwords. */
  onlyFailures?: boolean;
}

/**
 * Per-client limit for one endpoint (contract §6). Each endpoint gets its own counter. Counts
 * live in memory, which is right for a single API instance; several instances would need a
 * shared store such as Redis.
 */
export const createRateLimit = (
  { windowMinutes, max }: RateLimitSettings,
  logger: Logger,
  kind: string,
  { keyGenerator, message = API_MESSAGES.RATE_LIMITED, onlyFailures = false }: RateLimitOptions = {}
): RequestHandler =>
  rateLimit({
    windowMs: windowMinutes * 60_000,
    limit: max,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skipSuccessfulRequests: onlyFailures,
    ...(keyGenerator ? { keyGenerator } : {}),
    handler: ((req, res, _next, options) => {
      const resetTime = (req as typeof req & { rateLimit?: { resetTime?: Date } }).rateLimit
        ?.resetTime;
      const retryAfterSeconds = resetTime
        ? Math.max(1, Math.ceil((resetTime.getTime() - Date.now()) / 1000))
        : Math.ceil(options.windowMs / 1000);
      logger.warn({ kind }, 'rate limit exceeded');
      res.setHeader('Retry-After', String(retryAfterSeconds));
      sendError(res, HTTP_STATUS.TOO_MANY_REQUESTS, message);
    }) satisfies Options['handler'],
  });
