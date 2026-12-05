import { readFileSync } from 'node:fs';
import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import * as schema from './schema.js';
const sslOptions = (env) => {
    switch (env.DATABASE_SSL) {
        case 'disable':
            return false;
        case 'verify-full':
            return { ca: readFileSync(env.DATABASE_CA_CERT ?? '', 'utf8'), rejectUnauthorized: true };
        default:
            return { rejectUnauthorized: false };
    }
};
export const createPool = (env) => new pg.Pool({
    connectionString: env.DATABASE_URL,
    ssl: sslOptions(env),
    max: env.DATABASE_POOL_MAX,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
});
export const createDatabase = (pool) => drizzle(pool, { schema });
//# sourceMappingURL=client.js.map