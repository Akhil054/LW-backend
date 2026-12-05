import { readFileSync } from 'node:fs';
import { contactEnquiries, demoRequests } from '../src/database/schema.js';
import {
  createDatabaseAtMigration,
  createTestDatabase,
  type TestDatabase,
} from './helpers/testDatabase.js';

let testDb: TestDatabase;

beforeAll(async () => {
  testDb = await createTestDatabase();
});

afterAll(async () => {
  await testDb.close();
});

const demoRow = {
  fullName: 'Ravi Kumar',
  workEmail: 'ravi@example.com',
  countryCode: '+91',
  phoneNumber: '9876543210',
  companyName: 'Example Pvt Ltd',
  productSlug: 'cloud-devops',
  consentAt: new Date(),
  sourcePage: '/request-a-demo',
};

const contactRow = {
  fullName: 'Ravi Kumar',
  email: 'ravi@example.com',
  countryCode: '+91',
  phoneNumber: '9876543210',
  enquiryType: 'OTHER' as const,
  subject: 'General question',
  message: 'Hello, I would like to know more.',
  consentAt: new Date(),
  sourcePage: '/contact-us',
};

describe('initial migration', () => {
  it('creates both tables in the private website schema, not public', async () => {
    const { rows } = await testDb.client.query<{ table_schema: string; table_name: string }>(
      `select table_schema, table_name from information_schema.tables
       where table_name in ('demo_requests', 'contact_enquiries') order by table_name`
    );
    expect(rows).toEqual([
      { table_schema: 'website', table_name: 'contact_enquiries' },
      { table_schema: 'website', table_name: 'demo_requests' },
    ]);
  });

  it('enables row-level security on every table', async () => {
    const { rows } = await testDb.client.query<{ relname: string; relrowsecurity: boolean }>(
      `select c.relname, c.relrowsecurity from pg_class c
       join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'website' and c.relkind = 'r' order by c.relname`
    );
    expect(rows).toEqual(
      [
        'admin_list_views',
        'admin_users',
        'contact_enquiries',
        'customers',
        'demo_requests',
        'job_applications',
        'job_openings',
        'submission_replies',
        'submission_status_history',
      ].map((relname) => ({ relname, relrowsecurity: true }))
    );
  });

  it('generates sequential, zero-padded reference numbers per table', async () => {
    const first = await testDb.db.insert(demoRequests).values(demoRow).returning();
    const second = await testDb.db.insert(demoRequests).values(demoRow).returning();
    const enquiry = await testDb.db.insert(contactEnquiries).values(contactRow).returning();

    expect(first[0]?.referenceNo).toBe('LW-DR-0001');
    expect(second[0]?.referenceNo).toBe('LW-DR-0002');
    expect(enquiry[0]?.referenceNo).toBe('LW-CE-0001');
    expect(first[0]?.status).toBe('new');
  });

  it('keeps growing past 9999 without truncating', async () => {
    const { rows } = await testDb.client.query<{ ref: string; big: string }>(
      `select website.format_reference('LW-DR-', 7) as ref,
              website.format_reference('LW-DR-', 12345) as big`
    );
    expect(rows[0]).toEqual({ ref: 'LW-DR-0007', big: 'LW-DR-12345' });
  });

  it('rejects an unknown status', async () => {
    await expect(
      testDb.client.query(
        `insert into website.demo_requests
           (full_name, work_email, country_code, phone_number, company_name, product_slug,
            consent_at, source_page, status)
         values ('Ann Lee', 'a@b.co', '+91', '9876543210', 'Co', 'not-sure', now(), '/', 'bogus')`
      )
    ).rejects.toThrow(/invalid input value for enum website\.demo_request_status/);
  });
});

describe('0001_pbi_form_fields on a database that already has rows', () => {
  let upgraded: Awaited<ReturnType<typeof createDatabaseAtMigration>>;

  beforeAll(async () => {
    upgraded = await createDatabaseAtMigration(1);
    await upgraded.client.exec(`
      insert into website.demo_requests
        (full_name, work_email, country_code, phone_number, company_name, job_title,
         product_slug, message, consent_at, source_page)
      values ('Old Demo', 'old@example.com', '+91', '9876543210', 'Old Co', 'CTO',
              'cloud-devops', 'Existing message', now(), '/request-a-demo');
      insert into website.contact_enquiries
        (full_name, email, country_code, phone_number, enquiry_type, message, consent_at, source_page)
      values
        ('Ann Lee', 'a@example.com', '+91', '9876543210', 'SALES', 'Old sales enquiry', now(), '/'),
        ('Ben Roy', 'b@example.com', '+91', '9876543210', 'CAREERS', 'Old careers enquiry', now(), '/'),
        ('Cal Das', 'c@example.com', '+91', '9876543210', 'MEDIA', 'Old media enquiry', now(), '/');
    `);
    await upgraded.migrateAll();
  });

  afterAll(async () => {
    await upgraded.close();
  });

  it('keeps the old message as Business Requirements and drops Job Title', async () => {
    const { rows } = await upgraded.client.query<Record<string, unknown>>(
      'select * from website.demo_requests'
    );
    expect(rows[0]).toMatchObject({
      business_requirements: 'Existing message',
      additional_comments: null,
      reference_no: 'LW-DR-0001',
    });
    expect(rows[0]).not.toHaveProperty('job_title');
    expect(rows[0]).not.toHaveProperty('message');
  });

  it('maps old enquiry types to the PBI types and adds a subject', async () => {
    const { rows } = await upgraded.client.query<{ enquiry_type: string; subject: string }>(
      'select enquiry_type, subject from website.contact_enquiries order by id'
    );
    expect(rows).toEqual([
      { enquiry_type: 'PRODUCT_ENQUIRY', subject: 'Website enquiry' },
      { enquiry_type: 'CAREER_OPPORTUNITIES', subject: 'Website enquiry' },
      { enquiry_type: 'OTHER', subject: 'Website enquiry' },
    ]);
  });

  it('enforces the new rules after the upgrade', async () => {
    await expect(
      upgraded.client.query(
        `insert into website.contact_enquiries
           (full_name, email, country_code, phone_number, enquiry_type, subject, message, consent_at, source_page)
         values ('Dev Rao', 'd@example.com', '+91', '9876543210', 'SALES', 'Hello', 'Old type message', now(), '/')`
      )
    ).rejects.toThrow(/contact_enquiries_enquiry_type_check/);
    await expect(
      upgraded.client.query(
        `insert into website.demo_requests
           (full_name, work_email, country_code, company_name, product_slug, consent_at, source_page)
         values ('Eve Sen', 'e@example.com', '+91', 'Co', 'not-sure', now(), '/')`
      )
    ).rejects.toThrow(/demo_requests_phone_pair_check/);
  });
});

describe('0004_admin_panel on a database that already has rows', () => {
  const statuses = async (client: { query: TestDatabase['client']['query'] }) =>
    (
      await client.query<{ status: string; type: string }>(
        `select status::text as status, pg_typeof(status)::text as type
         from website.demo_requests order by id`
      )
    ).rows;

  it('keeps every existing status, converts the column to the enum, and can be undone', async () => {
    const before = await createDatabaseAtMigration(4);
    await before.client.exec(`
      insert into website.demo_requests
        (full_name, work_email, company_name, product_slug, consent_at, source_page, status)
      values ('Ann Lee', 'a@example.com', 'Co', 'not-sure', now(), '/', 'new'),
             ('Ben Roy', 'b@example.com', 'Co', 'not-sure', now(), '/', 'contacted'),
             ('Cal Das', 'c@example.com', 'Co', 'not-sure', now(), '/', 'closed');
    `);
    await before.migrateTo(5);
    expect(await statuses(before.client)).toEqual(
      ['new', 'contacted', 'closed'].map((status) => ({
        status,
        type: 'website.demo_request_status',
      }))
    );

    await before.client.exec(readFileSync('./drizzle/down/0004_admin_panel.down.sql', 'utf8'));
    expect(await statuses(before.client)).toEqual(
      ['new', 'contacted', 'closed'].map((status) => ({ status, type: 'text' }))
    );
    await before.migrateTo(5);
    expect((await statuses(before.client))[0]?.type).toBe('website.demo_request_status');
    await before.close();
  });
});
