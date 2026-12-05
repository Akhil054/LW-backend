import { readFileSync } from 'node:fs';
import type { PGlite } from '@electric-sql/pglite';
import {
  createDatabaseAtMigration,
  createTestDatabase,
  type TestDatabase,
} from './helpers/testDatabase.js';

/** Migration 0006: the job_openings table and the job_applications changes, tested in SQL. */

const DOWN_SCRIPT = readFileSync('./drizzle/down/0006_job_openings.down.sql', 'utf8');
const MIGRATIONS_BEFORE_0006 = 6;

type Value = string | number | null | string[] | Uint8Array;

const insertRow = (client: PGlite, table: string, row: Record<string, Value>) => {
  const columns = Object.keys(row);
  const placeholders = columns.map((_, index) => `$${index + 1}`).join(', ');
  return client.query<{ id: number }>(
    `insert into website.${table} (${columns.join(', ')}) values (${placeholders}) returning id`,
    Object.values(row)
  );
};

const createAdmin = async (client: PGlite) =>
  (
    await client.query<{ id: number }>(
      `insert into website.admin_users (name, email, password_hash, role)
       values ('Ann Admin', 'ann@example.com', 'hash', 'ADMIN') returning id`
    )
  ).rows[0]!.id;

const openingRow = (createdBy: number, overrides: Record<string, Value> = {}) => ({
  slug: 'backend-intern',
  title: 'Backend Intern',
  headline: 'Help build the APIs behind our products.',
  requirements: ['Basic Node.js', 'Basic SQL'],
  responsibilities: ['Write API endpoints', 'Write tests'],
  experience_min_years: 0,
  experience_max_years: 1,
  employment_type: 'internship',
  work_mode: 'hybrid',
  location: 'Bengaluru, India',
  application_deadline: '2027-01-31',
  created_by: createdBy,
  ...overrides,
});

/** An application as the API wrote it before 0006 (no job_title / job_opening_id). */
const oldApplication = (jobSlug: string, status: string, name: string) => ({
  full_name: name,
  email: `${name.split(' ')[0]!.toLowerCase()}@example.com`,
  country_code: '+91',
  phone_number: '9876543210',
  job_slug: jobSlug,
  status,
  resume_file_name: 'cv.pdf',
  resume_mime_type: 'application/pdf',
  resume_size_bytes: 5,
  resume_data: Buffer.from('%PDF-'),
  consent_at: new Date().toISOString(),
  source_page: '/careers',
});

const newApplication = (jobSlug: string, jobTitle: string, jobOpeningId: number | null) => ({
  ...oldApplication(jobSlug, 'new', 'Dev Rao'),
  job_title: jobTitle,
  job_opening_id: jobOpeningId,
});

/** Runs the down script in one transaction, like `npm run db:rollback`. */
const rollback = async (client: PGlite) => {
  try {
    await client.exec(`begin; ${DOWN_SCRIPT} commit;`);
  } catch (error) {
    await client.exec('rollback');
    throw error;
  }
};

const columnsOf = async (client: PGlite) =>
  (
    await client.query<{ column_name: string }>(
      `select column_name from information_schema.columns
       where table_schema = 'website' and table_name = 'job_applications'`
    )
  ).rows.map((row) => row.column_name);

describe('job_openings rules', () => {
  let testDb: TestDatabase;
  let adminId: number;

  beforeAll(async () => {
    testDb = await createTestDatabase();
    adminId = await createAdmin(testDb.client);
  });
  afterAll(async () => {
    await testDb.close();
  });
  afterEach(async () => {
    await testDb.client.exec('truncate website.job_applications, website.job_openings');
  });

  it('accepts a valid draft, starting as draft with no publish time', async () => {
    await insertRow(testDb.client, 'job_openings', openingRow(adminId));
    const { rows } = await testDb.client.query<{ status: string; published_at: Date | null }>(
      'select status, published_at from website.job_openings'
    );
    expect(rows).toEqual([{ status: 'draft', published_at: null }]);
  });

  it('allows an open-ended experience (5+ years) and no deadline', async () => {
    await expect(
      insertRow(
        testDb.client,
        'job_openings',
        openingRow(adminId, {
          experience_min_years: 5,
          experience_max_years: null,
          application_deadline: null,
        })
      )
    ).resolves.toBeDefined();
  });

  it.each<[string, Record<string, Value>, RegExp]>([
    ['a slug with spaces', { slug: 'Backend Intern' }, /job_openings_slug_format_check/],
    ['the reserved slug "general"', { slug: 'general' }, /job_openings_slug_not_general_check/],
    ['a too-short title', { title: 'QA' }, /job_openings_title_length_check/],
    ['a too-short headline', { headline: 'Short' }, /job_openings_headline_length_check/],
    ['no requirements', { requirements: [] }, /job_openings_requirements_count_check/],
    [
      '21 responsibilities',
      { responsibilities: Array.from({ length: 21 }, (_, i) => `Task ${i}`) },
      /job_openings_responsibilities_count_check/,
    ],
    [
      'max years below min years',
      { experience_min_years: 3, experience_max_years: 1 },
      /job_openings_experience_check/,
    ],
    ['negative experience', { experience_min_years: -1 }, /job_openings_experience_check/],
    ['an unknown work mode', { work_mode: 'moon' }, /invalid input value for enum/],
    ['an unknown employment type', { employment_type: 'gig' }, /invalid input value for enum/],
    [
      'published without a publish time',
      { status: 'published' },
      /job_openings_published_at_check/,
    ],
  ])('rejects %s', async (_label, overrides, error) => {
    await expect(
      insertRow(testDb.client, 'job_openings', openingRow(adminId, overrides))
    ).rejects.toThrow(error);
  });

  it('rejects a duplicate slug', async () => {
    await insertRow(testDb.client, 'job_openings', openingRow(adminId));
    await expect(insertRow(testDb.client, 'job_openings', openingRow(adminId))).rejects.toThrow(
      /job_openings_slug_unique/
    );
  });

  it('links an application to its opening and refuses to delete an opening that has one', async () => {
    const opening = await insertRow(testDb.client, 'job_openings', openingRow(adminId));
    const openingId = opening.rows[0]!.id;
    await insertRow(
      testDb.client,
      'job_applications',
      newApplication('backend-intern', 'Backend Intern', openingId)
    );
    await expect(
      testDb.client.query('delete from website.job_openings where id = $1', [openingId])
    ).rejects.toThrow(/job_applications_job_opening_id_job_openings_id_fk/);
  });

  it('keeps a general application free of any opening', async () => {
    const opening = await insertRow(testDb.client, 'job_openings', openingRow(adminId));
    await expect(
      insertRow(
        testDb.client,
        'job_applications',
        newApplication('general', 'General application', opening.rows[0]!.id)
      )
    ).rejects.toThrow(/job_applications_general_has_no_opening_check/);
  });

  it('requires the job title on every application', async () => {
    await expect(
      insertRow(testDb.client, 'job_applications', oldApplication('general', 'new', 'Eve Sen'))
    ).rejects.toThrow(/null value in column "job_title"/);
  });
});

describe('0006_job_openings on a database that already has applications', () => {
  let db: Awaited<ReturnType<typeof createDatabaseAtMigration>>;

  beforeAll(async () => {
    db = await createDatabaseAtMigration(MIGRATIONS_BEFORE_0006);
    // Same shape as the live data: one new and one closed application for retired sample roles.
    await insertRow(
      db.client,
      'job_applications',
      oldApplication('full-stack-developer', 'new', 'Ann Lee')
    );
    await insertRow(
      db.client,
      'job_applications',
      oldApplication('qa-engineer', 'closed', 'Ben Roy')
    );
    await insertRow(db.client, 'job_applications', oldApplication('general', 'new', 'Cal Das'));
    await db.migrateTo(MIGRATIONS_BEFORE_0006 + 1);
  });
  afterAll(async () => {
    await db.close();
  });

  it('keeps every application, its status, reference and resume, and fills in the job title', async () => {
    const { rows } = await db.client.query(
      `select reference_no, job_slug, job_title, job_opening_id, status::text as status,
              resume_size_bytes
       from website.job_applications order by id`
    );
    expect(rows).toEqual([
      {
        reference_no: 'LW-JA-0001',
        job_slug: 'full-stack-developer',
        job_title: 'Full Stack Developer',
        job_opening_id: null,
        status: 'new',
        resume_size_bytes: 5,
      },
      {
        reference_no: 'LW-JA-0002',
        job_slug: 'qa-engineer',
        job_title: 'QA Engineer',
        job_opening_id: null,
        status: 'closed',
        resume_size_bytes: 5,
      },
      {
        reference_no: 'LW-JA-0003',
        job_slug: 'general',
        job_title: 'General application',
        job_opening_id: null,
        status: 'new',
        resume_size_bytes: 5,
      },
    ]);
  });

  it('accepts applications for new openings (the fixed role list is gone)', async () => {
    const adminId = await createAdmin(db.client);
    const opening = await insertRow(db.client, 'job_openings', openingRow(adminId));
    await expect(
      insertRow(
        db.client,
        'job_applications',
        newApplication('backend-intern', 'Backend Intern', opening.rows[0]!.id)
      )
    ).resolves.toBeDefined();
  });

  it('the down script refuses while an application for a new opening exists, and changes nothing', async () => {
    await expect(rollback(db.client)).rejects.toThrow(/job_applications_job_slug_check/);
    expect(await columnsOf(db.client)).toContain('job_title');
  });

  it('the down script undoes everything once those applications are gone, and 0006 applies again', async () => {
    await db.client.exec(`delete from website.job_applications where job_slug = 'backend-intern'`);
    await rollback(db.client);

    const columns = await columnsOf(db.client);
    expect(columns).not.toContain('job_title');
    expect(columns).not.toContain('job_opening_id');
    const { rows: tables } = await db.client.query(
      `select 1 from information_schema.tables
       where table_schema = 'website' and table_name = 'job_openings'`
    );
    expect(tables).toEqual([]);
    const { rows: kept } = await db.client.query('select id from website.job_applications');
    expect(kept).toHaveLength(3);

    await db.migrateTo(MIGRATIONS_BEFORE_0006 + 1);
    const { rows: titles } = await db.client.query<{ job_title: string }>(
      'select job_title from website.job_applications order by id'
    );
    expect(titles.map((row) => row.job_title)).toEqual([
      'Full Stack Developer',
      'QA Engineer',
      'General application',
    ]);
  });
});
