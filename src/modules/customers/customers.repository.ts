import { asc, eq, getTableColumns, like, max, or, sql } from 'drizzle-orm';
import type { Executor } from '../../database/client.js';
import { customers, type CustomerRow, type NewCustomerRow } from '../../database/schema.js';

/** Fields an admin edits on the form (everything except the slug, status, logo and bookkeeping). */
export type CustomerContent = Pick<
  NewCustomerRow,
  | 'name'
  | 'industry'
  | 'productSlug'
  | 'outcome'
  | 'summary'
  | 'challenge'
  | 'delivered'
  | 'results'
  | 'displayOrder'
>;

/** Every column except the logo bytes, which are only read by the logo endpoints. */
const { logoData: _logoData, ...ADMIN_COLUMNS } = getTableColumns(customers);

/** What the website shows: no ids, admins or logo bytes. */
const PUBLIC_COLUMNS = {
  slug: customers.slug,
  name: customers.name,
  industry: customers.industry,
  productSlug: customers.productSlug,
  outcome: customers.outcome,
  summary: customers.summary,
  challenge: customers.challenge,
  delivered: customers.delivered,
  results: customers.results,
  logoMimeType: customers.logoMimeType,
  updatedAt: customers.updatedAt,
};

const LOGO_COLUMNS = { mimeType: customers.logoMimeType, data: customers.logoData };

const inDisplayOrder = [asc(customers.displayOrder), asc(customers.id)];

/** A logo as stored: both values are null when the customer has none. */
export interface StoredLogo {
  mimeType: string | null;
  data: Buffer | null;
}

export const createCustomerRepository = (db: Executor) => ({
  /** Customers the website lists, in display order. */
  listPublished: () =>
    db
      .select(PUBLIC_COLUMNS)
      .from(customers)
      .where(eq(customers.status, 'published'))
      .orderBy(...inDisplayOrder),

  async findPublishedLogoBySlug(slug: string): Promise<StoredLogo | undefined> {
    const [row] = await db
      .select({ ...LOGO_COLUMNS, status: customers.status })
      .from(customers)
      .where(eq(customers.slug, slug));
    return row?.status === 'published' ? row : undefined;
  },

  /** Every customer for the admin panel, in the website's order. */
  listAll: () =>
    db
      .select(ADMIN_COLUMNS)
      .from(customers)
      .orderBy(...inDisplayOrder),

  async findById(id: number) {
    const [row] = await db.select(ADMIN_COLUMNS).from(customers).where(eq(customers.id, id));
    return row;
  },

  async findLogoById(id: number): Promise<StoredLogo | undefined> {
    const [row] = await db.select(LOGO_COLUMNS).from(customers).where(eq(customers.id, id));
    return row;
  },

  /** The current row (without the logo bytes), locked until the surrounding transaction ends. */
  async lockById(id: number): Promise<Omit<CustomerRow, 'logoData'> | undefined> {
    const [row] = await db
      .select(ADMIN_COLUMNS)
      .from(customers)
      .where(eq(customers.id, id))
      .for('update');
    return row;
  },

  /** Serialises slug and display-order choice so two new customers never collide. */
  async lockForCreate(): Promise<void> {
    await db.execute(sql`select pg_advisory_xact_lock(hashtext('website.customers.slug'))`);
  },

  /** Slugs equal to `base` or `base-<n>`, to pick the next free one. */
  async slugsLike(base: string): Promise<string[]> {
    const rows = await db
      .select({ slug: customers.slug })
      .from(customers)
      .where(or(eq(customers.slug, base), like(customers.slug, `${base}-%`)))
      .orderBy(asc(customers.slug));
    return rows.map((row) => row.slug);
  },

  /** The highest display order in use, or null when there are no customers. */
  async lastDisplayOrder(): Promise<number | null> {
    const [row] = await db.select({ last: max(customers.displayOrder) }).from(customers);
    return row?.last ?? null;
  },

  async insert(row: NewCustomerRow): Promise<number> {
    const [created] = await db.insert(customers).values(row).returning({ id: customers.id });
    if (!created) throw new Error('Insert returned no row');
    return created.id;
  },

  async update(id: number, changes: Partial<NewCustomerRow>): Promise<void> {
    await db.update(customers).set(changes).where(eq(customers.id, id));
  },

  async delete(id: number): Promise<void> {
    await db.delete(customers).where(eq(customers.id, id));
  },
});

export type CustomerRepository = ReturnType<typeof createCustomerRepository>;
