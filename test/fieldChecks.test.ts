import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import {
  createDatabaseAtMigration,
  createTestDatabase,
  type TestDatabase,
} from './helpers/testDatabase.js';

/** Migration 0003: field checks written straight to the database, bypassing the API. */

const NEW_CHECKS = [
  'contact_enquiries_full_name_length_check',
  'contact_enquiries_email_length_check',
  'contact_enquiries_phone_number_digits_check',
  'contact_enquiries_company_name_length_check',
  'contact_enquiries_message_length_check',
  'demo_requests_full_name_length_check',
  'demo_requests_email_length_check',
  'demo_requests_phone_number_digits_check',
  'demo_requests_company_name_length_check',
  'demo_requests_country_code_check',
  'job_applications_full_name_length_check',
  'job_applications_email_length_check',
  'job_applications_phone_number_digits_check',
];

type Row = Record<string, string | null | Uint8Array>;
type Table = 'demo_requests' | 'contact_enquiries' | 'job_applications';

const person = { full_name: 'Ravi Kumar', country_code: '+91', phone_number: '9876543210' };
const meta = { consent_at: new Date().toISOString(), source_page: '/' };

const VALID: Record<Table, Row> = {
  demo_requests: {
    ...person,
    ...meta,
    work_email: 'ravi@example.com',
    company_name: 'Example Pvt Ltd',
    product_slug: 'cloud-devops',
  },
  contact_enquiries: {
    ...person,
    ...meta,
    email: 'ravi@example.com',
    enquiry_type: 'OTHER',
    subject: 'General question',
    message: 'Hello, I would like to know more.',
  },
  job_applications: {
    ...person,
    ...meta,
    email: 'ravi@example.com',
    job_slug: 'general',
    job_title: 'General application',
    resume_file_name: 'cv.pdf',
    resume_mime_type: 'application/pdf',
    resume_size_bytes: '5',
    resume_data: Buffer.from('%PDF-'),
  },
};

const insert = (client: PGlite, table: Table, overrides: Row = {}) => {
  const row = { ...VALID[table], ...overrides };
  const columns = Object.keys(row);
  const placeholders = columns.map((_, index) => `$${index + 1}`).join(', ');
  return client.query(
    `insert into website.${table} (${columns.join(', ')}) values (${placeholders})`,
    Object.values(row)
  );
};

const existingChecks = async (client: PGlite) =>
  (
    await client.query<{ conname: string }>(
      'select conname from pg_constraint where conname = any($1) order by conname',
      [NEW_CHECKS]
    )
  ).rows.map((row) => row.conname);

const email255 = `${'a'.repeat(249)}@b.com`;

let testDb: TestDatabase;
beforeAll(async () => {
  testDb = await createTestDatabase();
});
afterAll(async () => {
  await testDb.close();
});

describe('0003_field_checks rejects bad rows', () => {
  it.each<[Table, string, string, string]>([
    ['demo_requests', 'full_name', 'A', 'full_name_length'],
    ['demo_requests', 'full_name', 'x'.repeat(101), 'full_name_length'],
    ['demo_requests', 'work_email', email255, 'email_length'],
    ['demo_requests', 'company_name', 'C', 'company_name_length'],
    ['demo_requests', 'company_name', 'x'.repeat(151), 'company_name_length'],
    ['demo_requests', 'phone_number', '98765 43210', 'phone_number_digits'],
    ['demo_requests', 'phone_number', '12345', 'phone_number_digits'],
    ['demo_requests', 'phone_number', '1'.repeat(15), 'phone_number_digits'],
    ['demo_requests', 'country_code', '+999', 'country_code'],
    ['contact_enquiries', 'full_name', 'A', 'full_name_length'],
    ['contact_enquiries', 'email', email255, 'email_length'],
    ['contact_enquiries', 'company_name', 'C', 'company_name_length'],
    ['contact_enquiries', 'phone_number', '+919876543210', 'phone_number_digits'],
    ['contact_enquiries', 'message', 'Too short', 'message_length'],
    ['contact_enquiries', 'message', 'x'.repeat(2001), 'message_length'],
    ['job_applications', 'full_name', 'x'.repeat(101), 'full_name_length'],
    ['job_applications', 'email', email255, 'email_length'],
    ['job_applications', 'phone_number', '98765-43210', 'phone_number_digits'],
  ])('%s.%s = %j → %s check', async (table, column, value, check) => {
    await expect(insert(testDb.client, table, { [column]: value })).rejects.toThrow(
      new RegExp(`${table}_${check}_check`)
    );
  });
});

describe('0003_field_checks accepts what the API accepts', () => {
  it('accepts values exactly at the limits', async () => {
    const atLimits = { full_name: 'x'.repeat(100), phone_number: '1'.repeat(14) };
    await insert(testDb.client, 'demo_requests', {
      ...atLimits,
      country_code: '+44',
      work_email: `${'a'.repeat(248)}@b.com`,
      company_name: 'x'.repeat(150),
    });
    await insert(testDb.client, 'contact_enquiries', {
      full_name: 'Al',
      phone_number: '123456',
      company_name: 'Co',
      message: 'x'.repeat(2000),
    });
    await insert(testDb.client, 'job_applications', atLimits);
  });

  it('counts characters like the API (an emoji is one character)', async () => {
    await insert(testDb.client, 'contact_enquiries', {
      full_name: 'Zoë',
      message: '😀'.repeat(10),
    });
  });

  it('allows the optional fields to be left empty', async () => {
    await insert(testDb.client, 'demo_requests', { country_code: null, phone_number: null });
    await insert(testDb.client, 'contact_enquiries', { company_name: null });
  });

  it('leaves the contact and careers country code to the API', async () => {
    await insert(testDb.client, 'contact_enquiries', { country_code: '+999' });
    await insert(testDb.client, 'job_applications', { country_code: '+999' });
  });
});

describe('0003_field_checks migration', () => {
  it('refuses to apply over an existing bad row and changes nothing', async () => {
    const before0003 = await createDatabaseAtMigration(3);
    await insert(before0003.client, 'demo_requests', { full_name: 'A' });
    await expect(before0003.migrateAll()).rejects.toThrow();
    expect(await existingChecks(before0003.client)).toEqual([]);
    await before0003.close();
  });

  it('the down script removes all 13 checks and the migration can be applied again', async () => {
    const at0003 = await createDatabaseAtMigration(4);
    expect(await existingChecks(at0003.client)).toHaveLength(NEW_CHECKS.length);

    await at0003.client.exec(readFileSync('./drizzle/down/0003_field_checks.down.sql', 'utf8'));
    expect(await existingChecks(at0003.client)).toEqual([]);
    await insert(at0003.client, 'demo_requests', { full_name: 'A' });
    await at0003.client.exec("delete from website.demo_requests where full_name = 'A'");

    await at0003.reapply();
    expect(await existingChecks(at0003.client)).toHaveLength(NEW_CHECKS.length);
    await at0003.close();
  });
});
