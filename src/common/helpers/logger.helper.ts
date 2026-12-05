import { pino, type Logger } from 'pino';

export type { Logger };

/**
 * Structured JSON logger. Personal data (names, emails, phones, messages) must never be passed
 * to it; log reference numbers and ids instead.
 */
export const createLogger = (level: string): Logger =>
  pino({
    level,
    base: { service: 'leadwisdom-website-backend' },
    redact: { paths: ['req.headers.cookie', 'req.headers.authorization'], remove: true },
  });

interface ErrorLike {
  name?: unknown;
  code?: unknown;
  cause?: unknown;
}

const readString = (value: unknown): string | undefined =>
  typeof value === 'string' ? value : undefined;

/**
 * The parts of an error that are safe to log: its type and the driver code (e.g. PostgreSQL
 * SQLSTATE "23514"). Messages and stacks are never logged, because database errors embed the
 * query parameters, which are visitors' form data.
 */
export const describeError = (error: unknown): { errorType: string; errorCode?: string } => {
  const details = (error ?? {}) as ErrorLike;
  const cause = (details.cause ?? {}) as ErrorLike;
  const errorCode = readString(cause.code) ?? readString(details.code);
  return {
    errorType: readString(details.name) ?? typeof error,
    ...(errorCode ? { errorCode } : {}),
  };
};
