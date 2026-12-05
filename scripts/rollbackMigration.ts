/**
 * Undoes one migration by running its down script, drizzle/down/<tag>.down.sql, in a single
 * transaction: either everything is undone or nothing changes. Only the newest migration in
 * drizzle/meta/_journal.json can be rolled back, so migrations are always undone in order.
 * Afterwards, remove or revert the matching schema change before running `db:migrate` again.
 *
 * Usage: npm run db:rollback -- <tag>      e.g. npm run db:rollback -- 0003_field_checks
 */
import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from '../src/config/env.config.js';
import { createPool } from '../src/database/client.js';
import { createLogger, describeError } from '../src/common/helpers/logger.helper.js';

const TAG_PATTERN = /^\d{4}_[a-z0-9_]+$/;

const logger = createLogger('info');
const tag = process.argv[2] ?? '';
const journal = JSON.parse(readFileSync('drizzle/meta/_journal.json', 'utf8')) as {
  entries: { tag: string }[];
};
const newest = journal.entries.at(-1)?.tag;
const downFile = `drizzle/down/${tag}.down.sql`;

if (!TAG_PATTERN.test(tag) || tag !== newest || !existsSync(downFile)) {
  logger.error(
    { tag, newest },
    'give the newest migration tag that has a down script (drizzle/down/<tag>.down.sql)'
  );
  process.exit(1);
}

const env = parseEnv(process.env);
// Same connection as drizzle-kit migrate: the migrations URL when set, otherwise the app URL.
const pool = createPool({
  ...env,
  DATABASE_URL: process.env.DATABASE_URL_MIGRATIONS || env.DATABASE_URL,
});
const client = await pool.connect();

try {
  await client.query('begin');
  await client.query(readFileSync(downFile, 'utf8'));
  await client.query('commit');
  logger.info({ tag }, 'migration rolled back');
} catch (error) {
  await client.query('rollback');
  logger.error(describeError(error), 'rollback failed; nothing changed');
  process.exitCode = 1;
} finally {
  client.release();
  await pool.end();
}
