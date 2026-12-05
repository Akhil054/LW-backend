import { readFileSync } from 'node:fs';
import { drizzle } from 'drizzle-orm/node-postgres';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import pg from 'pg';
import type { Env } from '../config/env.config.js';
import * as schema from './schema.js';

export type Database = PgDatabase<PgQueryResultHKT, typeof schema>;
export type Executor = Database | Parameters<Parameters<Database['transaction']>[0]>[0];

const sslOptions = (env: Env): pg.PoolConfig['ssl'] => {
  switch (env.DATABASE_SSL) {
    case 'disable':
      return false;
    case 'verify-full':
      return { ca: readFileSync(env.DATABASE_CA_CERT ?? '', 'utf8'), rejectUnauthorized: true };
    default:
      return { rejectUnauthorized: false };
  }
};

export const createPool = (env: Env): pg.Pool =>
  new pg.Pool({
    connectionString: env.DATABASE_URL,
    ssl: sslOptions(env),
    max: env.DATABASE_POOL_MAX,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  });

export const createDatabase = (pool: pg.Pool): Database => drizzle(pool, { schema });
