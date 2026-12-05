import { z } from 'zod';
import type { SubmissionTypeConfig } from './admin-submissions.config.js';
import {
  ADMIN_LIMITS as LIMITS,
  SORT_FIELDS,
  type SortField,
} from '../../constants/admin.constants.js';
import { ADMIN_MESSAGES as MESSAGES } from '../../constants/messages.constants.js';
import { isRealIsoDate } from '../../common/helpers/date.helper.js';

/** Query strings arrive as strings; a blank value means "not given". */
const optionalQuery = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (value === '' ? undefined : value), schema.optional());

const isoDate = z.string().refine(isRealIsoDate, MESSAGES.DATE_INVALID);

const SORT_VALUES = SORT_FIELDS.flatMap((field) => [field, `-${field}`]) as [string, ...string[]];

export const createListQuerySchema = (config: SubmissionTypeConfig) =>
  z
    .object({
      page: optionalQuery(z.coerce.number().int().min(1)).default(1),
      pageSize: optionalQuery(z.coerce.number().int().min(1).max(LIMITS.PAGE_SIZE_MAX)).default(
        LIMITS.PAGE_SIZE_DEFAULT
      ),
      status: optionalQuery(z.enum(config.statuses, { error: MESSAGES.STATUS_INVALID })),
      search: optionalQuery(z.string().trim().max(LIMITS.SEARCH_MAX)),
      category: optionalQuery(z.string().trim().max(LIMITS.SEARCH_MAX)),
      from: optionalQuery(isoDate),
      to: optionalQuery(isoDate),
      sort: optionalQuery(z.enum(SORT_VALUES)).default('-createdAt'),
    })
    .transform(({ sort, ...filters }) => ({
      ...filters,
      sortField: sort.replace('-', '') as SortField,
      descending: sort.startsWith('-'),
    }));

export type ListQuery = z.infer<ReturnType<typeof createListQuerySchema>>;

/** Maps the form's own filter (?productSlug=, ?enquiryType=, ?jobSlug=) to `category`. */
export const readListQuery = (config: SubmissionTypeConfig, query: Record<string, unknown>) => ({
  ...query,
  category: query[config.category.param],
});

export const createStatusChangeSchema = (config: SubmissionTypeConfig) =>
  z.object({
    status: z.enum(config.statuses, { error: MESSAGES.STATUS_INVALID }),
    note: z.preprocess(
      (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
      z.string().trim().max(LIMITS.NOTE_MAX, MESSAGES.NOTE_TOO_LONG).optional()
    ),
  });

export type StatusChangeInput = z.infer<ReturnType<typeof createStatusChangeSchema>>;
