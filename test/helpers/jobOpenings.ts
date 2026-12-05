import { eq } from 'drizzle-orm';
import { JOB_DEADLINE_TIME_ZONE } from '../../src/constants/career.constants.js';
import type { Database } from '../../src/database/client.js';
import { adminUsers, jobOpenings } from '../../src/database/schema.js';
import { createJobOpeningSchema } from '../../src/modules/job-openings/job-openings.validator.js';
import { createJobOpeningService } from '../../src/modules/job-openings/job-openings.service.js';
import { todayIn } from '../../src/common/helpers/date.helper.js';

/** What the admin panel's job form sends for a published opening. */
export const validOpeningPayload = (overrides: Record<string, unknown> = {}) => ({
  title: 'QA Engineer',
  headline: 'Plan and run testing across our web and mobile apps.',
  requirements: ['1+ year of manual or automated testing', 'Basic SQL'],
  responsibilities: ['Write test plans', 'Report and verify bugs'],
  experienceMinYears: 1,
  experienceMaxYears: 3,
  employmentType: 'full_time',
  workMode: 'hybrid',
  location: 'Bengaluru, India',
  applicationDeadline: null,
  status: 'published',
  ...overrides,
});

/** A calendar date `days` away from today (Indian time), as YYYY-MM-DD. */
export const dayFromToday = (days: number): string => {
  const date = new Date(`${todayIn(JOB_DEADLINE_TIME_ZONE)}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

const OWNER_EMAIL = 'opening-owner@example.com';

/** The admin recorded as creator of seeded openings (created once per database). */
const ownerId = async (db: Database): Promise<number> => {
  const [existing] = await db
    .select({ id: adminUsers.id })
    .from(adminUsers)
    .where(eq(adminUsers.email, OWNER_EMAIL));
  if (existing) return existing.id;
  const [created] = await db
    .insert(adminUsers)
    .values({ name: 'Opening Owner', email: OWNER_EMAIL, passwordHash: 'x', role: 'ADMIN' })
    .returning({ id: adminUsers.id });
  return created!.id;
};

/** Creates an opening through the service (published by default) and returns its row. */
export const seedOpening = async (db: Database, overrides: Record<string, unknown> = {}) => {
  const input = createJobOpeningSchema.parse(validOpeningPayload(overrides));
  const result = await createJobOpeningService(db).create(input, await ownerId(db));
  if (result.outcome !== 'ok') throw new Error(`seedOpening failed: ${result.outcome}`);
  const [row] = await db.select().from(jobOpenings).where(eq(jobOpenings.id, result.id));
  return row!;
};

/** Moves a deadline into the past directly (the API refuses to publish one). */
export const expireOpening = (db: Database, id: number) =>
  db
    .update(jobOpenings)
    .set({ applicationDeadline: dayFromToday(-1) })
    .where(eq(jobOpenings.id, id));
