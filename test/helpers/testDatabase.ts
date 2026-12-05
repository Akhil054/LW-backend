import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import type { Database } from '../../src/database/client.js';
import * as schema from '../../src/database/schema.js';
import { createLogger } from '../../src/common/helpers/logger.helper.js';

export interface TestDatabase {
  client: PGlite;
  db: Database;
  close: () => Promise<void>;
}

/** A fresh in-memory PostgreSQL with the real migrations from ./drizzle applied. */
export const createTestDatabase = async (): Promise<TestDatabase> => {
  const client = new PGlite();
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: './drizzle', migrationsSchema: 'drizzle' });
  return { client, db: db as unknown as Database, close: () => client.close() };
};

export const silentLogger = createLogger('silent');

/**
 * Empties the submission tables (and their replies and history) and the job openings, and
 * restarts numbering at 0001.
 */
export const resetDatabase = async (client: PGlite): Promise<void> => {
  await client.exec(`
    truncate website.demo_requests, website.contact_enquiries, website.job_applications,
      website.job_openings, website.submission_replies, website.submission_status_history restart identity;
    alter sequence website.demo_request_ref_seq restart;
    alter sequence website.contact_enquiry_ref_seq restart;
    alter sequence website.job_application_ref_seq restart;
  `);
};

/**
 * An in-memory PostgreSQL with only the first `count` migrations applied, for testing how a
 * later migration treats existing rows. `migrateTo(n)` goes up to the n-th migration,
 * `reapply` re-runs the first `count`, `migrateAll` applies every migration in ./drizzle.
 */
export const createDatabaseAtMigration = async (count: number) => {
  const folder = mkdtempSync(path.join(tmpdir(), 'lw-migrations-'));
  cpSync('./drizzle', folder, { recursive: true });
  const journalPath = path.join(folder, 'meta', '_journal.json');
  const journal = JSON.parse(readFileSync(journalPath, 'utf8')) as { entries: unknown[] };

  const client = new PGlite();
  const db = drizzle(client);
  /** Applies migrations up to the `n`-th (1-based), skipping those already applied. */
  const migrateTo = (n: number) => {
    writeFileSync(
      journalPath,
      JSON.stringify({ ...journal, entries: journal.entries.slice(0, n) })
    );
    return migrate(db, { migrationsFolder: folder, migrationsSchema: 'drizzle' });
  };
  await migrateTo(count);
  return {
    client,
    db,
    migrateTo,
    reapply: () => migrateTo(count),
    migrateAll: () => migrate(db, { migrationsFolder: './drizzle', migrationsSchema: 'drizzle' }),
    close: async () => {
      await client.close();
      rmSync(folder, { recursive: true, force: true });
    },
  };
};
