import { z } from 'zod';
import { ADMIN_LIMITS as LIMITS, SORT_FIELDS, } from '../../constants/admin.constants.js';
import { ADMIN_MESSAGES as MESSAGES } from '../../constants/messages.constants.js';
import { FIELD_LIMITS } from '../../constants/validation.constants.js';
import { isRealIsoDate } from '../submissions/submissions.demo-request.validator.js';
/** Query strings arrive as strings; a blank value means "not given". */
const optionalQuery = (schema) => z.preprocess((value) => (value === '' ? undefined : value), schema.optional());
const isoDate = z.string().refine(isRealIsoDate, MESSAGES.DATE_INVALID);
const SORT_VALUES = SORT_FIELDS.flatMap((field) => [field, `-${field}`]);
export const loginSchema = z.object({
    email: z
        .string({ error: MESSAGES.EMAIL_INVALID })
        .trim()
        .toLowerCase()
        .pipe(z.email(MESSAGES.EMAIL_INVALID).max(FIELD_LIMITS.EMAIL_MAX, MESSAGES.EMAIL_INVALID)),
    password: z
        .string({ error: MESSAGES.PASSWORD_REQUIRED })
        .min(1, MESSAGES.PASSWORD_REQUIRED)
        .max(200),
});
export const idSchema = z.coerce.number().int().positive();
export const createListQuerySchema = (config) => z
    .object({
    page: optionalQuery(z.coerce.number().int().min(1)).default(1),
    pageSize: optionalQuery(z.coerce.number().int().min(1).max(LIMITS.PAGE_SIZE_MAX)).default(LIMITS.PAGE_SIZE_DEFAULT),
    status: optionalQuery(z.enum(config.statuses, { error: MESSAGES.STATUS_INVALID })),
    search: optionalQuery(z.string().trim().max(LIMITS.SEARCH_MAX)),
    category: optionalQuery(z.string().trim().max(LIMITS.SEARCH_MAX)),
    from: optionalQuery(isoDate),
    to: optionalQuery(isoDate),
    sort: optionalQuery(z.enum(SORT_VALUES)).default('-createdAt'),
})
    .transform(({ sort, ...filters }) => ({
    ...filters,
    sortField: sort.replace('-', ''),
    descending: sort.startsWith('-'),
}));
/** Maps the form's own filter (?productSlug=, ?enquiryType=, ?jobSlug=) to `category`. */
export const readListQuery = (config, query) => ({
    ...query,
    category: query[config.category.param],
});
export const createStatusChangeSchema = (config) => z.object({
    status: z.enum(config.statuses, { error: MESSAGES.STATUS_INVALID }),
    note: z.preprocess((value) => (typeof value === 'string' && value.trim() === '' ? undefined : value), z.string().trim().max(LIMITS.NOTE_MAX, MESSAGES.NOTE_TOO_LONG).optional()),
});
export const replySchema = z.object({
    subject: z
        .string({ error: MESSAGES.REPLY_SUBJECT_LENGTH })
        .trim()
        .min(LIMITS.REPLY_SUBJECT_MIN, MESSAGES.REPLY_SUBJECT_LENGTH)
        .max(LIMITS.REPLY_SUBJECT_MAX, MESSAGES.REPLY_SUBJECT_LENGTH),
    body: z
        .string({ error: MESSAGES.REPLY_BODY_LENGTH })
        .trim()
        .min(LIMITS.REPLY_BODY_MIN, MESSAGES.REPLY_BODY_LENGTH)
        .max(LIMITS.REPLY_BODY_MAX, MESSAGES.REPLY_BODY_LENGTH),
});
//# sourceMappingURL=admin-submissions.validator.js.map