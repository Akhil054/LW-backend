import {
  GENERAL_APPLICATION,
  JOB_DEADLINE_TIME_ZONE,
  JOB_SLUG_BASE_MAX,
  type JobOpeningStatus,
} from '../../constants/career.constants.js';
import { JOB_OPENING_MESSAGES as MESSAGES } from '../../constants/messages.constants.js';
import type { Database } from '../../database/client.js';
import { createJobOpeningRepository, type JobOpeningContent } from './job-openings.repository.js';
import type { CreateJobOpeningInput, JobOpeningInput } from './job-openings.validator.js';
import { todayIn } from '../../common/helpers/date.helper.js';
import type { FieldError } from '../../common/helpers/api-response.helper.js';

export type JobOpeningResult =
  | { outcome: 'ok'; id: number }
  | { outcome: 'invalid'; errors: FieldError[] }
  | { outcome: 'not_found' | 'unchanged' | 'has_applications' };

/** The opening an application is for: null for a general application. */
export type ApplicationRole = { id: number; title: string } | null;

/** "full-stack-developer" from "Full Stack Developer"; never empty and never "general". */
export const slugFromTitle = (title: string): string => {
  const base = title
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, JOB_SLUG_BASE_MAX)
    .replace(/^-+|-+$/g, '');
  if (!base) return 'job';
  return base === GENERAL_APPLICATION ? `${base}-role` : base;
};

/** `base` if free, otherwise the first free `base-2`, `base-3`, … */
export const nextFreeSlug = (base: string, taken: readonly string[]): string => {
  if (!taken.includes(base)) return base;
  let suffix = 2;
  while (taken.includes(`${base}-${suffix}`)) suffix += 1;
  return `${base}-${suffix}`;
};

const deadlinePassed = (deadline: string | null | undefined, today: string) =>
  Boolean(deadline && deadline < today);

const pastDeadlineError: JobOpeningResult = {
  outcome: 'invalid',
  errors: [{ field: 'applicationDeadline', message: MESSAGES.DEADLINE_PAST }],
};

const contentOf = (input: JobOpeningInput): JobOpeningContent => ({
  title: input.title,
  headline: input.headline,
  requirements: input.requirements,
  responsibilities: input.responsibilities,
  experienceMinYears: input.experienceMinYears,
  experienceMaxYears: input.experienceMaxYears,
  employmentType: input.employmentType,
  workMode: input.workMode,
  location: input.location,
  applicationDeadline: input.applicationDeadline,
});

/**
 * Job openings: managed in the admin panel, listed on the website while open (published and
 * not past the deadline day, Indian time). `today` can be fixed in tests.
 */
export const createJobOpeningService = (
  db: Database,
  today: () => string = () => todayIn(JOB_DEADLINE_TIME_ZONE)
) => {
  const openings = createJobOpeningRepository(db);

  return {
    /** For the website's /careers page. */
    listOpen: () => openings.listOpen(today()),

    /**
     * Which opening a `jobSlug` from the apply form means: null for a general application,
     * undefined when there is no open opening with that slug (closed, expired or unknown).
     */
    async resolveApplicationRole(jobSlug: string): Promise<ApplicationRole | undefined> {
      if (jobSlug === GENERAL_APPLICATION) return null;
      return openings.findOpenBySlug(jobSlug, today());
    },

    /** Every opening, with `isExpired` for published ones whose deadline day has passed. */
    async listAll() {
      const day = today();
      return (await openings.listAll()).map((row) => ({
        ...row,
        isExpired: row.status === 'published' && deadlinePassed(row.applicationDeadline, day),
      }));
    },

    async detail(id: number) {
      const row = await openings.findById(id);
      if (!row) return undefined;
      return {
        ...row,
        isExpired: row.status === 'published' && deadlinePassed(row.applicationDeadline, today()),
      };
    },

    create: (input: CreateJobOpeningInput, adminId: number): Promise<JobOpeningResult> =>
      db.transaction(async (tx) => {
        const published = input.status !== 'draft';
        if (published && deadlinePassed(input.applicationDeadline, today())) {
          return pastDeadlineError;
        }
        const repository = createJobOpeningRepository(tx);
        await repository.lockSlugs();
        const base = slugFromTitle(input.title);
        const id = await repository.insert({
          ...contentOf(input),
          slug: nextFreeSlug(base, await repository.slugsLike(base)),
          status: input.status,
          publishedAt: published ? new Date() : null,
          createdBy: adminId,
          updatedBy: adminId,
        });
        return { outcome: 'ok', id };
      }),

    /** Replaces the content; the slug and status stay as they are. */
    update: (id: number, input: JobOpeningInput, adminId: number): Promise<JobOpeningResult> =>
      db.transaction(async (tx) => {
        const repository = createJobOpeningRepository(tx);
        const current = await repository.lockById(id);
        if (!current) return { outcome: 'not_found' };
        if (current.status === 'published' && deadlinePassed(input.applicationDeadline, today())) {
          return pastDeadlineError;
        }
        await repository.update(id, { ...contentOf(input), updatedBy: adminId });
        return { outcome: 'ok', id };
      }),

    /** Publish, close, reopen or move back to draft. The first publish time is kept. */
    changeStatus: (
      id: number,
      status: JobOpeningStatus,
      adminId: number
    ): Promise<JobOpeningResult> =>
      db.transaction(async (tx) => {
        const repository = createJobOpeningRepository(tx);
        const current = await repository.lockById(id);
        if (!current) return { outcome: 'not_found' };
        if (current.status === status) return { outcome: 'unchanged' };
        if (status === 'published' && deadlinePassed(current.applicationDeadline, today())) {
          return pastDeadlineError;
        }
        await repository.update(id, {
          status,
          publishedAt: current.publishedAt ?? (status === 'draft' ? null : new Date()),
          updatedBy: adminId,
        });
        return { outcome: 'ok', id };
      }),

    /** Only an opening nobody has applied to can be deleted; others are closed instead. */
    remove: (id: number): Promise<JobOpeningResult> =>
      db.transaction(async (tx) => {
        const repository = createJobOpeningRepository(tx);
        if (!(await repository.lockById(id))) return { outcome: 'not_found' };
        if ((await repository.countApplications(id)) > 0) return { outcome: 'has_applications' };
        await repository.delete(id);
        return { outcome: 'ok', id };
      }),

    /** The careers list's role filter: every slug applied for or in use, plus "general". */
    async roleSlugs() {
      return [...new Set([...(await openings.roleSlugs()), GENERAL_APPLICATION])].sort();
    },
  };
};

export type JobOpeningService = ReturnType<typeof createJobOpeningService>;
