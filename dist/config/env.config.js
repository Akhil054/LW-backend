import { z } from 'zod';
const booleanFlag = z
    .enum(['true', 'false', '1', '0'])
    .optional()
    .transform((value) => value === 'true' || value === '1');
const originList = (fallback) => z
    .string()
    .default(fallback)
    .transform((value) => value
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean));
const envSchema = z.object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
    /** App connection: Supabase session pooler (port 5432) or plain PostgreSQL. */
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    /**
     * TLS for the database. `require` encrypts without verifying the certificate;
     * `verify-full` also verifies it against DATABASE_CA_CERT (Supabase's downloadable CA).
     */
    DATABASE_SSL: z.enum(['disable', 'require', 'verify-full']).default('require'),
    DATABASE_CA_CERT: z.string().optional(),
    DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(50).default(5),
    /** Comma-separated list of origins allowed by CORS (the website). */
    ALLOWED_ORIGINS: originList('http://localhost:3000'),
    /**
     * Secret used to hash client IPs before storing them (abuse checks without keeping raw IPs).
     * Optional: when unset, no IP hash is stored. Generate with `openssl rand -hex 32`.
     */
    IP_HASH_SALT: z.preprocess((value) => (value === '' ? undefined : value), z.string().min(16, 'IP_HASH_SALT must be at least 16 characters').optional()),
    /** Rate limit per client IP, per form endpoint (contract §6). */
    RATE_LIMIT_WINDOW_MINUTES: z.coerce.number().int().min(1).max(1440).default(10),
    RATE_LIMIT_MAX: z.coerce.number().int().min(1).max(1000).default(5),
    /** Trust X-Forwarded-For from one proxy hop (set when behind a load balancer). */
    TRUST_PROXY: booleanFlag,
    /** Signs admin session cookies. Generate with `openssl rand -hex 32`. */
    ADMIN_SESSION_SECRET: z.string().min(32, 'ADMIN_SESSION_SECRET must be at least 32 characters'),
    /** Comma-separated origins of the admin app; admin changes from any other origin are refused. */
    ADMIN_ALLOWED_ORIGINS: originList('http://localhost:3001'),
    /** Sender and Reply-To of admin replies. */
    MAIL_FROM: z.string().default('Lead Wisdom Solutions <no-reply@leadwisdoms.com>'),
    MAIL_REPLY_TO: z.email().default('contact@leadwisdoms.com'),
});
export const parseEnv = (source) => {
    const result = envSchema.safeParse(source);
    if (!result.success) {
        const problems = result.error.issues
            .map((issue) => `  - ${issue.path.join('.') || 'env'}: ${issue.message}`)
            .join('\n');
        throw new Error(`Invalid environment configuration:\n${problems}`);
    }
    if (result.data.DATABASE_SSL === 'verify-full' && !result.data.DATABASE_CA_CERT) {
        throw new Error('DATABASE_CA_CERT is required when DATABASE_SSL=verify-full');
    }
    return result.data;
};
//# sourceMappingURL=env.config.js.map