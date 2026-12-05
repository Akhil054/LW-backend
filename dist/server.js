import { createApp } from './app.js';
import { parseEnv } from './config/env.config.js';
import { createDatabase, createPool } from './database/client.js';
import { createLogMailer } from './integrations/mail/mailer.js';
import { createLogger, describeError } from './common/helpers/logger.helper.js';
const env = parseEnv(process.env);
const logger = createLogger(env.LOG_LEVEL);
const pool = createPool(env);
const db = createDatabase(pool);
pool.on('error', (error) => logger.error(describeError(error), 'idle database client error'));
if (!env.IP_HASH_SALT)
    logger.warn('IP_HASH_SALT is not set; client IP hashes will not be stored');
const app = createApp({
    db,
    logger,
    allowedOrigins: env.ALLOWED_ORIGINS,
    rateLimit: { windowMinutes: env.RATE_LIMIT_WINDOW_MINUTES, max: env.RATE_LIMIT_MAX },
    trustProxy: env.TRUST_PROXY,
    ipHashSalt: env.IP_HASH_SALT,
    admin: {
        sessionSecret: env.ADMIN_SESSION_SECRET,
        allowedOrigins: env.ADMIN_ALLOWED_ORIGINS,
        // Development mailer (logs only) until an email provider is chosen.
        mailer: createLogMailer(logger),
        mailFrom: env.MAIL_FROM,
        mailReplyTo: env.MAIL_REPLY_TO,
    },
});
const server = app.listen(env.PORT, () => {
    logger.info({ port: env.PORT, env: env.NODE_ENV }, 'API listening');
});
const shutdown = (signal) => {
    logger.info({ signal }, 'shutting down');
    server.close(() => {
        pool
            .end()
            .then(() => process.exit(0))
            .catch(() => process.exit(1));
    });
    setTimeout(() => process.exit(1), 10_000).unref();
};
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
//# sourceMappingURL=server.js.map