import { z } from 'zod';
import {
  EMPLOYMENT_TYPES,
  JOB_OPENING_LIMITS as LIMITS,
  JOB_OPENING_STATUSES,
  WORK_MODES,
} from '../../constants/career.constants.js';
import { JOB_OPENING_MESSAGES as MESSAGES } from '../../constants/messages.constants.js';
import { isRealIsoDate } from '../../common/helpers/date.helper.js';

const text = (min: number, max: number, message: string) =>
  z.string({ error: message }).trim().min(min, message).max(max, message);

/** Bullet points: each trimmed, blank rows dropped (an empty row left in the form). */
const bulletList = z
  .array(z.string({ error: MESSAGES.LIST_ITEM_LENGTH }), { error: MESSAGES.LIST_COUNT })
  .transform((items) => items.map((item) => item.trim()).filter((item) => item !== ''))
  .pipe(
    z
      .array(z.string().max(LIMITS.LIST_ITEM_MAX, MESSAGES.LIST_ITEM_LENGTH))
      .min(LIMITS.LIST_ITEMS_MIN, MESSAGES.LIST_COUNT)
      .max(LIMITS.LIST_ITEMS_MAX, MESSAGES.LIST_COUNT)
  );

const years = (message: string) =>
  z
    .number({ error: message })
    .int(message)
    .min(0, message)
    .max(LIMITS.EXPERIENCE_YEARS_MAX, message);

/** Blank or null means "no deadline" (open until an admin closes it). */
const deadline = z.preprocess(
  (value) =>
    value === undefined || (typeof value === 'string' && value.trim() === '') ? null : value,
  z
    .string({ error: MESSAGES.DEADLINE_INVALID })
    .trim()
    .refine(isRealIsoDate, MESSAGES.DEADLINE_INVALID)
    .nullable()
);

/** Everything an admin fills in. The slug is made from the title on create and never changes. */
export const jobOpeningContentSchema = z
  .object({
    title: text(LIMITS.TITLE_MIN, LIMITS.TITLE_MAX, MESSAGES.TITLE_LENGTH),
    headline: text(LIMITS.HEADLINE_MIN, LIMITS.HEADLINE_MAX, MESSAGES.HEADLINE_LENGTH),
    requirements: bulletList,
    responsibilities: bulletList,
    experienceMinYears: years(MESSAGES.EXPERIENCE_MIN),
    /** Null means "min years or more" (e.g. 5+). */
    experienceMaxYears: years(MESSAGES.EXPERIENCE_MAX).nullable().default(null),
    employmentType: z.enum(EMPLOYMENT_TYPES, { error: MESSAGES.EMPLOYMENT_TYPE }),
    workMode: z.enum(WORK_MODES, { error: MESSAGES.WORK_MODE }),
    location: text(LIMITS.LOCATION_MIN, LIMITS.LOCATION_MAX, MESSAGES.LOCATION_LENGTH),
    applicationDeadline: deadline,
  })
  .refine(
    (opening) =>
      opening.experienceMaxYears === null ||
      opening.experienceMaxYears >= opening.experienceMinYears,
    { message: MESSAGES.EXPERIENCE_MAX, path: ['experienceMaxYears'] }
  );

const statusSchema = z.enum(JOB_OPENING_STATUSES, { error: MESSAGES.STATUS_INVALID });

/** Create: the content plus the starting status (a draft unless published straight away). */
export const createJobOpeningSchema = z.intersection(
  jobOpeningContentSchema,
  z.object({ status: statusSchema.default('draft') })
);

export const jobOpeningStatusSchema = z.object({ status: statusSchema });

export type JobOpeningInput = z.infer<typeof jobOpeningContentSchema>;
export type CreateJobOpeningInput = z.infer<typeof createJobOpeningSchema>;
