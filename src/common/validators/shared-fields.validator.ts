import { z } from 'zod';
import { COUNTRY_CODE_VALUES } from '../../constants/enquiry.constants.js';
import {
  FIELD_LIMITS,
  INDIA_COUNTRY_CODE,
  PATTERNS,
} from '../../constants/validation.constants.js';
import { VALIDATION_MESSAGES as MESSAGES } from '../../constants/messages.constants.js';
import type { FieldError } from '../helpers/api-response.helper.js';

/** Treat missing, null and whitespace-only optional fields the same: "not provided". */
const blankToUndefined = (value: unknown) =>
  value === null || value === undefined || (typeof value === 'string' && value.trim() === '')
    ? undefined
    : value;

const requiredText = (message: string) => z.string({ error: message }).trim().min(1, message);

/** A positive whole-number id from a route parameter. */
export const idSchema = z.coerce.number().int().positive();

export const optionalText = (message: string, max: number) =>
  z.preprocess(blankToUndefined, z.string({ error: message }).trim().max(max, message).optional());

export const fullNameSchema = requiredText(MESSAGES.NAME_REQUIRED).pipe(
  z
    .string()
    .min(FIELD_LIMITS.NAME_MIN, MESSAGES.NAME_LENGTH)
    .max(FIELD_LIMITS.NAME_MAX, MESSAGES.NAME_LENGTH)
    .regex(PATTERNS.NAME, MESSAGES.NAME_PATTERN)
);

export const emailSchema = (requiredMessage: string) =>
  requiredText(requiredMessage)
    .pipe(z.email(MESSAGES.EMAIL_INVALID).max(FIELD_LIMITS.EMAIL_MAX, MESSAGES.EMAIL_TOO_LONG))
    .transform((email) => email.toLowerCase());

export const countryCodeSchema = z.enum(COUNTRY_CODE_VALUES, {
  error: MESSAGES.COUNTRY_CODE_REQUIRED,
});

/** Shape only; the country-dependent rule runs in `getPhoneError` (see validateSubmission). */
export const phoneNumberSchema = z
  .string({ error: MESSAGES.PHONE_REQUIRED })
  .transform((raw) => normalizePhone(raw));

/** Optional contact number (Request a Demo): blank means "not given". */
export const optionalCountryCodeSchema = z.preprocess(
  blankToUndefined,
  countryCodeSchema.optional()
);
export const optionalPhoneNumberSchema = z.preprocess(
  blankToUndefined,
  phoneNumberSchema.optional()
);

export const subjectSchema = requiredText(MESSAGES.SUBJECT_REQUIRED).pipe(
  z
    .string()
    .min(FIELD_LIMITS.SUBJECT_MIN, MESSAGES.SUBJECT_LENGTH)
    .max(FIELD_LIMITS.SUBJECT_MAX, MESSAGES.SUBJECT_LENGTH)
);

const companyLength = z
  .string()
  .min(FIELD_LIMITS.COMPANY_MIN, MESSAGES.COMPANY_LENGTH)
  .max(FIELD_LIMITS.COMPANY_MAX, MESSAGES.COMPANY_LENGTH);

export const requiredCompanySchema = requiredText(MESSAGES.COMPANY_REQUIRED).pipe(companyLength);

export const optionalCompanySchema = z.preprocess(
  blankToUndefined,
  z.string({ error: MESSAGES.COMPANY_LENGTH }).trim().pipe(companyLength).optional()
);

export const consentSchema = z.literal(true, { error: MESSAGES.CONSENT_REQUIRED });

export const honeypotSchema = z.preprocess(
  (value) => (value === null || value === undefined ? '' : value),
  z.string({ error: MESSAGES.HONEYPOT_INVALID })
);

export const sourcePageSchema = z
  .string({ error: MESSAGES.SOURCE_PAGE_INVALID })
  .trim()
  .max(FIELD_LIMITS.SOURCE_PAGE_MAX, MESSAGES.SOURCE_PAGE_INVALID)
  .regex(PATTERNS.SOURCE_PAGE, MESSAGES.SOURCE_PAGE_INVALID);

export const normalizePhone = (raw: string): string => raw.trim().replace(PATTERNS.PHONE_STRIP, '');

/** Same rule and wording as the website's phone check. */
export const getPhoneError = (countryCode: unknown, rawPhone: unknown): string | undefined => {
  const digits = typeof rawPhone === 'string' ? normalizePhone(rawPhone) : '';
  if (!digits) return MESSAGES.PHONE_REQUIRED;
  if (countryCode === INDIA_COUNTRY_CODE) {
    return PATTERNS.PHONE_INDIA.test(digits) ? undefined : MESSAGES.PHONE_INDIA;
  }
  return PATTERNS.PHONE_INTL.test(digits) ? undefined : MESSAGES.PHONE_INTL;
};

export type ValidationResult<T> = { ok: true; data: T } | { ok: false; errors: FieldError[] };

/** The first message per top-level field, in issue order. */
export const firstErrorPerField = (issues: readonly z.core.$ZodIssue[]): Map<string, string> => {
  const errors = new Map<string, string>();
  for (const issue of issues) {
    const field = issue.path[0];
    if (typeof field === 'string' && !errors.has(field)) errors.set(field, issue.message);
  }
  return errors;
};

export const toFieldErrorList = (errors: Map<string, string>): FieldError[] =>
  [...errors].map(([field, message]) => ({ field, message }));

/** Parses input with a schema; on failure returns one { field, message } per field. */
export const parseWith = <T>(schema: z.ZodType<T>, input: unknown): ValidationResult<T> => {
  const result = schema.safeParse(input);
  return result.success
    ? { ok: true, data: result.data }
    : { ok: false, errors: toFieldErrorList(firstErrorPerField(result.error.issues)) };
};

const asRecord = (body: unknown): Record<string, unknown> =>
  body !== null && typeof body === 'object' && !Array.isArray(body)
    ? (body as Record<string, unknown>)
    : {};

export type PhoneRequirement = 'required' | 'optional';

/**
 * Validates a request body: one message per field (the first problem), plus the phone rule,
 * which depends on countryCode and so runs outside the schema. Unknown fields are dropped.
 * With an optional phone, a blank number is accepted and the country code is then ignored.
 */
export const validateSubmission = <T extends { countryCode?: string; phoneNumber?: string }>(
  schema: z.ZodType<T>,
  body: unknown,
  phone: PhoneRequirement = 'required'
): ValidationResult<T> => {
  const record = asRecord(body);
  const phoneGiven =
    typeof record.phoneNumber === 'string' && normalizePhone(record.phoneNumber) !== '';
  const checked =
    phone === 'optional' && !phoneGiven
      ? { ...record, countryCode: undefined, phoneNumber: undefined }
      : record;
  const result = schema.safeParse(checked);
  const errors = result.success
    ? new Map<string, string>()
    : firstErrorPerField(result.error.issues);
  if (phone === 'required' || phoneGiven) {
    if (!countryCodeSchema.safeParse(record.countryCode).success && !errors.has('countryCode')) {
      errors.set('countryCode', MESSAGES.COUNTRY_CODE_REQUIRED);
    }
    const phoneError = getPhoneError(record.countryCode, record.phoneNumber);
    if (phoneError) errors.set('phoneNumber', phoneError);
  }

  if (errors.size > 0 || !result.success) {
    return { ok: false, errors: toFieldErrorList(errors) };
  }
  return { ok: true, data: result.data };
};
