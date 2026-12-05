import { pino } from 'pino';
/**
 * Structured JSON logger. Personal data (names, emails, phones, messages) must never be passed
 * to it; log reference numbers and ids instead.
 */
export const createLogger = (level) => pino({
    level,
    base: { service: 'leadwisdom-website-backend' },
    redact: { paths: ['req.headers.cookie', 'req.headers.authorization'], remove: true },
});
const readString = (value) => typeof value === 'string' ? value : undefined;
/**
 * The parts of an error that are safe to log: its type and the driver code (e.g. PostgreSQL
 * SQLSTATE "23514"). Messages and stacks are never logged, because database errors embed the
 * query parameters, which are visitors' form data.
 */
export const describeError = (error) => {
    const details = (error ?? {});
    const cause = (details.cause ?? {});
    const errorCode = readString(cause.code) ?? readString(details.code);
    return {
        errorType: readString(details.name) ?? typeof error,
        ...(errorCode ? { errorCode } : {}),
    };
};
//# sourceMappingURL=logger.helper.js.map