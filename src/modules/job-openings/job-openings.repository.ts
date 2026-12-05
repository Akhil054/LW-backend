import {
  and,
  asc,
  count,
  desc,
  eq,
  getTableColumns,
  gte,
  isNull,
  like,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import type { Executor } from '../../database/client.js';
import { jobApplications, jobOpenings } from '../../database/schema.js';

export type JobOpeningRow = typeof jobOpenings.$inferSelect;
export type NewJobOpeningRow = typeof jobOpenings.$inferInsert;
/** Fields an admin edits (everything except the slug, status and bookkeeping). */
export type JobOpeningContent = Pick<
  NewJobOpeningRow,
  | 'title'
  | 'headline'
  | 'requirements'
  | 'responsibilities'
  | 'experienceMinYears'
  | 'experienceMaxYears'
  | 'employmentType'
  | 'workMode'
  | 'location'
  | 'applicationDeadline'
>;

/** What the website shows: no ids, admins or timestamps other than the publish date. */
const PUBLIC_COLUMNS = {
  slug: jobOpenings.slug,
  title: jobOpenings.title,
  headline: jobOpenings.headline,
  requirements: jobOpenings.requirements,
  responsibilities: jobOpenings.responsibilities,
  experienceMinYears: jobOpenings.experienceMinYears,
  experienceMaxYears: jobOpenings.experienceMaxYears,
  employmentType: jobOpenings.employmentType,
  workMode: jobOpenings.workMode,
  location: jobOpenings.location,
  applicationDeadline: jobOpenings.applicationDeadline,
  publishedAt: jobOpenings.publishedAt,
};

/** Published, and the deadline (if any) is `today` or later. */
const isOpenOn = (today: string): SQL | undefined =>
  and(
    eq(jobOpenings.status, 'published'),
    or(isNull(jobOpenings.applicationDeadline), gte(jobOpenings.applicationDeadline, today))
  );

/**
 * Applications per opening. Columns are written with their table on purpose: inside a select,
 * Drizzle renders bare column names, and a bare "id" here would mean job_applications.id.
 */
const applicationCount = sql<number>`(
  select count(*)::int from ${jobApplications} as "application"
  where "application"."job_opening_id" = ${jobOpenings}."id"
)`;

export const createJobOpeningRepository = (db: Executor) => ({
  /** Openings the website lists, newest first. */
  listOpen: (today: string) =>
    db
      .select(PUBLIC_COLUMNS)
      .from(jobOpenings)
      .where(isOpenOn(today))
      .orderBy(desc(jobOpenings.publishedAt), desc(jobOpenings.id)),

  async findOpenBySlug(slug: string, today: string) {
    const [row] = await db
      .select({ id: jobOpenings.id, title: jobOpenings.title })
      .from(jobOpenings)
      .where(and(eq(jobOpenings.slug, slug), isOpenOn(today)));
    return row;
  },

  /** Every opening for the admin panel (most recently changed first), with its application count. */
  listAll: () =>
    db
      .select({ ...getTableColumns(jobOpenings), applicationCount })
      .from(jobOpenings)
      .orderBy(desc(jobOpenings.updatedAt), desc(jobOpenings.id)),

  async findById(id: number) {
    const [row] = await db
      .select({ ...getTableColumns(jobOpenings), applicationCount })
      .from(jobOpenings)
      .where(eq(jobOpenings.id, id));
    return row;
  },

  /** The current row, locked until the surrounding transaction ends. */
  async lockById(id: number): Promise<JobOpeningRow | undefined> {
    const [row] = await db.select().from(jobOpenings).where(eq(jobOpenings.id, id)).for('update');
    return row;
  },

  /** Serialises slug choice so two openings with the same title get different slugs. */
  async lockSlugs(): Promise<void> {
    await db.execute(sql`select pg_advisory_xact_lock(hashtext('website.job_openings.slug'))`);
  },

  /** Slugs equal to `base` or `base-<n>`, to pick the next free one. */
  async slugsLike(base: string): Promise<string[]> {
    const rows = await db
      .select({ slug: jobOpenings.slug })
      .from(jobOpenings)
      .where(or(eq(jobOpenings.slug, base), like(jobOpenings.slug, `${base}-%`)))
      .orderBy(asc(jobOpenings.slug));
    return rows.map((row) => row.slug);
  },

  async insert(row: NewJobOpeningRow): Promise<number> {
    const [created] = await db.insert(jobOpenings).values(row).returning({ id: jobOpenings.id });
    if (!created) throw new Error('Insert returned no row');
    return created.id;
  },

  async update(id: number, changes: Partial<NewJobOpeningRow>): Promise<void> {
    await db.update(jobOpenings).set(changes).where(eq(jobOpenings.id, id));
  },

  async countApplications(id: number): Promise<number> {
    const [row] = await db
      .select({ total: count() })
      .from(jobApplications)
      .where(eq(jobApplications.jobOpeningId, id));
    return row?.total ?? 0;
  },

  async delete(id: number): Promise<void> {
    await db.delete(jobOpenings).where(eq(jobOpenings.id, id));
  },

  /** Every slug applied for, plus every opening's slug: the careers list's role filter. */
  async roleSlugs(): Promise<string[]> {
    const rows = await db
      .select({ slug: jobApplications.jobSlug })
      .from(jobApplications)
      .union(db.select({ slug: jobOpenings.slug }).from(jobOpenings));
    return rows.map((row) => row.slug).sort();
  },
});

export type JobOpeningRepository = ReturnType<typeof createJobOpeningRepository>;
