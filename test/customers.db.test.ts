import { readFileSync } from 'node:fs';
import type { PGlite } from '@electric-sql/pglite';
import { CUSTOMER_LIMITS } from '../src/constants/customer.constants.js';
import {
  createDatabaseAtMigration,
  createTestDatabase,
  type TestDatabase,
} from './helpers/testDatabase.js';

/** Migration 0007: the customers table and its five seeded sample customers, tested in SQL. */

const DOWN_SCRIPT = readFileSync('./drizzle/down/0007_customers.down.sql', 'utf8');
const MIGRATIONS_BEFORE_0007 = 7;

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const JPEG_SIGNATURE = Buffer.from([0xff, 0xd8, 0xff]);

type Value = string | number | null | string[] | Uint8Array;

const insertCustomer = (client: PGlite, overrides: Record<string, Value> = {}) => {
  const row: Record<string, Value> = {
    slug: 'acme-logistics',
    name: 'Acme Logistics',
    industry: 'Logistics',
    product_slug: 'mobility-management-platform',
    outcome: 'Dispatch and tracking on one screen.',
    summary: 'Acme moved dispatch from phone calls to one shared platform.',
    challenge: ['Dispatch ran on phone calls and spreadsheets.'],
    delivered: ['A dispatch board', 'Live tracking'],
    results: JSON.stringify([
      { title: 'One view', description: 'Everyone sees the same board.', icon: 'eye' },
    ]),
    ...overrides,
  };
  const columns = Object.keys(row);
  const placeholders = columns.map((_, index) => `$${index + 1}`).join(', ');
  return client.query<{ id: number }>(
    `insert into website.customers (${columns.join(', ')}) values (${placeholders}) returning id`,
    Object.values(row)
  );
};

const customersTableExists = async (client: PGlite) =>
  (
    await client.query(
      `select 1 from information_schema.tables
       where table_schema = 'website' and table_name = 'customers'`
    )
  ).rows.length === 1;

/** Runs the down script in one transaction, like `npm run db:rollback`. */
const rollback = async (client: PGlite) => {
  try {
    await client.exec(`begin; ${DOWN_SCRIPT} commit;`);
  } catch (error) {
    await client.exec('rollback');
    throw error;
  }
};

describe('0007_customers seed', () => {
  let testDb: TestDatabase;

  beforeAll(async () => {
    testDb = await createTestDatabase();
  });
  afterAll(async () => {
    await testDb.close();
  });

  it('adds the five sample customers, published, in the website order', async () => {
    const { rows } = await testDb.client.query(
      `select slug, name, product_slug, status::text as status, display_order,
              published_at is not null as has_published_at, created_by
       from website.customers order by display_order`
    );
    expect(rows).toEqual(
      [
        ['steedgo', 'SteedGo', 'mobility-management-platform', 10],
        ['urbannest', 'UrbanNest', 'society-management-system', 20],
        ['retailconnect', 'RetailConnect', 'business-management-platform', 30],
        ['smartfleet', 'SmartFleet', 'mobility-management-platform', 40],
        ['bizflow', 'BizFlow', 'ai-automation-platform', 50],
      ].map(([slug, name, productSlug, order]) => ({
        slug,
        name,
        product_slug: productSlug,
        status: 'published',
        display_order: order,
        has_published_at: true,
        created_by: null,
      }))
    );
  });

  it('keeps the case study content: summary, challenge, delivered and results', async () => {
    const { rows } = await testDb.client.query<{
      outcome: string;
      challenge: string[];
      delivered: string[];
      results: { title: string; description: string; icon: string }[];
    }>(
      `select outcome, challenge, delivered, results from website.customers where slug = 'steedgo'`
    );
    const steedgo = rows[0]!;
    expect(steedgo.outcome).toBe('Bookings, fleet and hub ops on one platform.');
    expect(steedgo.challenge).toHaveLength(2);
    expect(steedgo.delivered).toHaveLength(4);
    expect(steedgo.results[0]).toEqual({
      title: 'One source of truth',
      description: 'Riders, hub staff and managers see the same availability in real time.',
      icon: 'eye',
    });
  });

  it('stores the real logo files, and none for SmartFleet', async () => {
    const { rows } = await testDb.client.query<{
      slug: string;
      logo_data: Uint8Array | null;
      logo_mime_type: string | null;
      logo_size_bytes: number | null;
    }>(
      `select slug, logo_data, logo_mime_type, logo_size_bytes
       from website.customers order by display_order`
    );
    const bySlug = Object.fromEntries(rows.map((row) => [row.slug, row]));
    for (const slug of ['steedgo', 'urbannest', 'retailconnect']) {
      const logo = Buffer.from(bySlug[slug]!.logo_data!);
      expect(bySlug[slug]!.logo_mime_type).toBe('image/png');
      expect(logo.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE)).toBe(true);
      expect(bySlug[slug]!.logo_size_bytes).toBe(logo.length);
    }
    const bizflow = Buffer.from(bySlug.bizflow!.logo_data!);
    expect(bySlug.bizflow!.logo_mime_type).toBe('image/jpeg');
    expect(bizflow.subarray(0, JPEG_SIGNATURE.length).equals(JPEG_SIGNATURE)).toBe(true);
    expect(bySlug.smartfleet).toMatchObject({
      logo_data: null,
      logo_mime_type: null,
      logo_size_bytes: null,
    });
  });
});

describe('customers rules', () => {
  let testDb: TestDatabase;

  beforeAll(async () => {
    testDb = await createTestDatabase();
  });
  afterAll(async () => {
    await testDb.close();
  });
  afterEach(async () => {
    await testDb.client.exec(`delete from website.customers where slug = 'acme-logistics'`);
  });

  it('accepts a valid customer without a logo, starting as draft at the top of the order', async () => {
    await insertCustomer(testDb.client);
    const { rows } = await testDb.client.query(
      `select status::text as status, published_at, display_order
       from website.customers where slug = 'acme-logistics'`
    );
    expect(rows).toEqual([{ status: 'draft', published_at: null, display_order: 0 }]);
  });

  it('accepts a complete logo', async () => {
    const logo = Buffer.concat([PNG_SIGNATURE, Buffer.from('rest')]);
    await expect(
      insertCustomer(testDb.client, {
        logo_data: logo,
        logo_mime_type: 'image/png',
        logo_size_bytes: logo.length,
      })
    ).resolves.toBeDefined();
  });

  const results = (count: number) =>
    JSON.stringify(
      Array.from({ length: count }, (_, i) => ({ title: `R${i}`, description: 'D', icon: 'eye' }))
    );

  it.each<[string, Record<string, Value>, RegExp]>([
    ['a slug with spaces', { slug: 'Acme Logistics' }, /customers_slug_format_check/],
    ['a one-letter name', { name: 'A' }, /customers_name_length_check/],
    ['a one-letter industry', { industry: 'L' }, /customers_industry_length_check/],
    ['an unknown product', { product_slug: 'cloud-devops' }, /customers_product_slug_check/],
    ['a too-short outcome', { outcome: 'Short' }, /customers_outcome_length_check/],
    ['a too-short summary', { summary: 'Short' }, /customers_summary_length_check/],
    ['no challenge', { challenge: [] }, /customers_challenge_count_check/],
    [
      'too many challenge paragraphs',
      { challenge: Array.from({ length: CUSTOMER_LIMITS.CHALLENGE_ITEMS_MAX + 1 }, () => 'P') },
      /customers_challenge_count_check/,
    ],
    ['nothing delivered', { delivered: [] }, /customers_delivered_count_check/],
    ['no results', { results: '[]' }, /customers_results_count_check/],
    [
      'too many results',
      { results: results(CUSTOMER_LIMITS.RESULTS_MAX + 1) },
      /customers_results_count_check/,
    ],
    [
      'results that are not a list',
      { results: '{"title":"x"}' },
      // Both results checks fail; PostgreSQL may name either one.
      /customers_results_(is_array|count)_check/,
    ],
    [
      'a logo without its type and size',
      { logo_data: PNG_SIGNATURE },
      /customers_logo_complete_check/,
    ],
    [
      'an SVG logo',
      { logo_data: Buffer.from('<svg/>'), logo_mime_type: 'image/svg+xml', logo_size_bytes: 6 },
      /customers_logo_mime_type_check/,
    ],
    [
      'a logo size that does not match the file',
      { logo_data: PNG_SIGNATURE, logo_mime_type: 'image/png', logo_size_bytes: 99 },
      /customers_logo_size_check/,
    ],
    ['a negative display order', { display_order: -1 }, /customers_display_order_check/],
    ['an unknown status', { status: 'archived' }, /invalid input value for enum/],
    ['published without a publish time', { status: 'published' }, /customers_published_at_check/],
    ['hidden without a publish time', { status: 'hidden' }, /customers_published_at_check/],
  ])('rejects %s', async (_label, overrides, error) => {
    await expect(insertCustomer(testDb.client, overrides)).rejects.toThrow(error);
  });

  it('rejects a duplicate slug', async () => {
    await expect(insertCustomer(testDb.client, { slug: 'steedgo' })).rejects.toThrow(
      /customers_slug_unique/
    );
  });
});

describe('0007_customers down script', () => {
  let db: Awaited<ReturnType<typeof createDatabaseAtMigration>>;

  beforeAll(async () => {
    db = await createDatabaseAtMigration(MIGRATIONS_BEFORE_0007 + 1);
  });
  afterAll(async () => {
    await db.close();
  });

  it('removes the table and its status type, and 0007 applies again with the same seed', async () => {
    await rollback(db.client);
    expect(await customersTableExists(db.client)).toBe(false);
    const { rows: types } = await db.client.query(
      `select 1 from pg_type t join pg_namespace n on n.oid = t.typnamespace
       where n.nspname = 'website' and t.typname = 'customer_status'`
    );
    expect(types).toEqual([]);

    await db.migrateTo(MIGRATIONS_BEFORE_0007 + 1);
    expect(await customersTableExists(db.client)).toBe(true);
    const { rows } = await db.client.query('select slug from website.customers');
    expect(rows).toHaveLength(5);
  });
});
