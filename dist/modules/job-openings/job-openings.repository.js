import { and, asc, count, desc, eq, getTableColumns, gte, isNull, like, or, sql, } from 'drizzle-orm';
import { jobApplications, jobOpenings } from '../../database/schema.js';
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
const isOpenOn = (today) => and(eq(jobOpenings.status, 'published'), or(isNull(jobOpenings.applicationDeadline), gte(jobOpenings.applicationDeadline, today)));
/**
 * Applications per opening. Columns are written with their table on purpose: inside a select,
 * Drizzle renders bare column names, and a bare "id" here would mean job_applications.id.
 */
const applicationCount = sql `(
  select count(*)::int from ${jobApplications} as "application"
  where "application"."job_opening_id" = ${jobOpenings}."id"
)`;
export const createJobOpeningRepository = (db) => ({
    /** Openings the website lists, newest first. */
    listOpen: (today) => db
        .select(PUBLIC_COLUMNS)
        .from(jobOpenings)
        .where(isOpenOn(today))
        .orderBy(desc(jobOpenings.publishedAt), desc(jobOpenings.id)),
    async findOpenBySlug(slug, today) {
        const [row] = await db
            .select({ id: jobOpenings.id, title: jobOpenings.title })
            .from(jobOpenings)
            .where(and(eq(jobOpenings.slug, slug), isOpenOn(today)));
        return row;
    },
    /** Every opening for the admin panel (most recently changed first), with its application count. */
    listAll: () => db
        .select({ ...getTableColumns(jobOpenings), applicationCount })
        .from(jobOpenings)
        .orderBy(desc(jobOpenings.updatedAt), desc(jobOpenings.id)),
    async findById(id) {
        const [row] = await db
            .select({ ...getTableColumns(jobOpenings), applicationCount })
            .from(jobOpenings)
            .where(eq(jobOpenings.id, id));
        return row;
    },
    /** The current row, locked until the surrounding transaction ends. */
    async lockById(id) {
        const [row] = await db.select().from(jobOpenings).where(eq(jobOpenings.id, id)).for('update');
        return row;
    },
    /** Serialises slug choice so two openings with the same title get different slugs. */
    async lockSlugs() {
        await db.execute(sql `select pg_advisory_xact_lock(hashtext('website.job_openings.slug'))`);
    },
    /** Slugs equal to `base` or `base-<n>`, to pick the next free one. */
    async slugsLike(base) {
        const rows = await db
            .select({ slug: jobOpenings.slug })
            .from(jobOpenings)
            .where(or(eq(jobOpenings.slug, base), like(jobOpenings.slug, `${base}-%`)))
            .orderBy(asc(jobOpenings.slug));
        return rows.map((row) => row.slug);
    },
    async insert(row) {
        const [created] = await db.insert(jobOpenings).values(row).returning({ id: jobOpenings.id });
        if (!created)
            throw new Error('Insert returned no row');
        return created.id;
    },
    async update(id, changes) {
        await db.update(jobOpenings).set(changes).where(eq(jobOpenings.id, id));
    },
    async countApplications(id) {
        const [row] = await db
            .select({ total: count() })
            .from(jobApplications)
            .where(eq(jobApplications.jobOpeningId, id));
        return row?.total ?? 0;
    },
    async delete(id) {
        await db.delete(jobOpenings).where(eq(jobOpenings.id, id));
    },
    /** Every slug applied for, plus every opening's slug: the careers list's role filter. */
    async roleSlugs() {
        const rows = await db
            .select({ slug: jobApplications.jobSlug })
            .from(jobApplications)
            .union(db.select({ slug: jobOpenings.slug }).from(jobOpenings));
        return rows.map((row) => row.slug).sort();
    },
});
//# sourceMappingURL=job-openings.repository.js.map