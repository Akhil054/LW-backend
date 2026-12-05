/**
 * Removes rows created by the website’s @backend end-to-end tests (emails e2e+…@example.com),
 * then, only if both tables are empty, restarts ids and reference numbers so the first real
 * submission is LW-DR-0001 / LW-CE-0001. Real submissions are never touched.
 *
 * Usage: npm run db:cleanup-e2e
 */
import { parseEnv } from '../src/config/env.config.js';
import { createPool } from '../src/database/client.js';
import { createLogger, describeError } from '../src/common/helpers/logger.helper.js';

const TEST_EMAIL = 'e2e+%@example.com';

const env = parseEnv(process.env);
const logger = createLogger('info');
const pool = createPool(env);
const client = await pool.connect();

try {
  await client.query('begin');
  const deleteTestRows = async (table: string, emailColumn: string) =>
    (await client.query(`delete from website.${table} where ${emailColumn} like $1`, [TEST_EMAIL]))
      .rowCount;
  const deleted = {
    demo: await deleteTestRows('demo_requests', 'work_email'),
    contact: await deleteTestRows('contact_enquiries', 'email'),
    application: await deleteTestRows('job_applications', 'email'),
  };
  const { rows } = await client.query<{ demo: number; contact: number; application: number }>(
    'select (select count(*) from website.demo_requests)::int as demo, ' +
      '(select count(*) from website.contact_enquiries)::int as contact, ' +
      '(select count(*) from website.job_applications)::int as application'
  );
  const remaining = rows[0] ?? { demo: -1, contact: -1, application: -1 };
  const reset = remaining.demo === 0 && remaining.contact === 0 && remaining.application === 0;
  if (reset) {
    await client.query(`
      alter sequence website.demo_request_ref_seq restart with 1;
      alter sequence website.contact_enquiry_ref_seq restart with 1;
      alter table website.demo_requests alter column id restart with 1;
      alter table website.contact_enquiries alter column id restart with 1;
      alter sequence website.job_application_ref_seq restart with 1;
      alter table website.job_applications alter column id restart with 1;
    `);
  }
  await client.query('commit');
  logger.info(
    { deleted, remaining, numberingReset: reset },
    reset ? 'test rows removed; numbering reset to 0001' : 'test rows removed; real rows kept'
  );
} catch (error) {
  await client.query('rollback');
  logger.error(describeError(error), 'cleanup failed; nothing changed');
  process.exitCode = 1;
} finally {
  client.release();
  await pool.end();
}
