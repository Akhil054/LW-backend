import path from 'node:path';
import { z } from 'zod';
import {
  JOB_OPENING_LIMITS,
  JOB_SLUG_PATTERN,
  RESUME_TYPES,
  type ResumeExtension,
} from '../../constants/career.constants.js';
import { FIELD_LIMITS, PATTERNS } from '../../constants/validation.constants.js';
import { VALIDATION_MESSAGES as MESSAGES } from '../../constants/messages.constants.js';
import { matchesFileSignature } from '../../common/helpers/file-signature.helper.js';
import {
  consentSchema,
  countryCodeSchema,
  emailSchema,
  fullNameSchema,
  honeypotSchema,
  phoneNumberSchema,
  sourcePageSchema,
  validateSubmission,
  type ValidationResult,
} from '../../common/validators/shared-fields.validator.js';

const RESERVED_FILE_NAME_CHARACTERS = new Set(['<', '>', ':', '"', '/', '\\', '|', '?', '*']);
const FIRST_PRINTABLE_CODE = 0x20;
const DELETE_CODE = 0x7f;

const isSafeFileNameCharacter = (character: string): boolean => {
  const code = character.codePointAt(0) ?? 0;
  return (
    code >= FIRST_PRINTABLE_CODE &&
    code !== DELETE_CODE &&
    !RESERVED_FILE_NAME_CHARACTERS.has(character)
  );
};

export interface ResumeFile {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  data: Buffer;
}

/** Keeps only a safe base name: no folders, control or reserved characters, bounded length. */
const toSafeFileName = (raw: string): string =>
  [...path.basename(raw.replace(/\\/g, '/'))]
    .map((character) => (isSafeFileNameCharacter(character) ? character : '_'))
    .join('')
    .trim()
    .slice(-FIELD_LIMITS.RESUME_FILE_NAME_MAX);

const extensionOf = (fileName: string): ResumeExtension | undefined => {
  const extension = path.extname(fileName).slice(1).toLowerCase();
  return extension in RESUME_TYPES ? (extension as ResumeExtension) : undefined;
};

/**
 * The resume travels inside the JSON body as Base64. It is decoded once, then checked for
 * presence, size, an allowed extension and matching file content (magic bytes).
 */
const resumeSchema = z
  .object(
    {
      fileName: z.string({ error: MESSAGES.RESUME_TYPE }),
      contentBase64: z.string({ error: MESSAGES.RESUME_REQUIRED }),
    },
    { error: MESSAGES.RESUME_REQUIRED }
  )
  .transform((resume, ctx): ResumeFile => {
    const fileName = toSafeFileName(resume.fileName);
    const extension = extensionOf(fileName);
    if (!extension) {
      ctx.addIssue({ code: 'custom', message: MESSAGES.RESUME_TYPE });
      return z.NEVER;
    }
    const encoded = resume.contentBase64.trim();
    if (encoded === '' || !PATTERNS.BASE64.test(encoded)) {
      ctx.addIssue({ code: 'custom', message: MESSAGES.RESUME_REQUIRED });
      return z.NEVER;
    }
    const data = Buffer.from(encoded, 'base64');
    if (data.length > FIELD_LIMITS.RESUME_MAX_BYTES) {
      ctx.addIssue({ code: 'custom', message: MESSAGES.RESUME_TOO_LARGE });
      return z.NEVER;
    }
    if (!matchesFileSignature(data, extension)) {
      ctx.addIssue({ code: 'custom', message: MESSAGES.RESUME_TYPE });
      return z.NEVER;
    }
    return { fileName, mimeType: RESUME_TYPES[extension], sizeBytes: data.length, data };
  });

export const jobApplicationSchema = z.object({
  fullName: fullNameSchema,
  email: emailSchema(MESSAGES.EMAIL_REQUIRED),
  countryCode: countryCodeSchema,
  phoneNumber: phoneNumberSchema,
  /** An opening's slug or "general". Whether that opening is open is checked against the database. */
  jobSlug: z
    .string({ error: MESSAGES.JOB_ROLE_REQUIRED })
    .trim()
    .max(JOB_OPENING_LIMITS.SLUG_MAX, MESSAGES.JOB_ROLE_REQUIRED)
    .regex(new RegExp(JOB_SLUG_PATTERN), MESSAGES.JOB_ROLE_REQUIRED),
  resume: resumeSchema,
  consent: consentSchema,
  website: honeypotSchema,
  sourcePage: sourcePageSchema,
});

export type JobApplicationInput = z.infer<typeof jobApplicationSchema>;

export const validateJobApplication = (body: unknown): ValidationResult<JobApplicationInput> =>
  validateSubmission(jobApplicationSchema, body, 'required');

/**
 * Second step for a valid application: finds the opening its jobSlug names. `findRole` returns
 * null for a general application and undefined when no open opening has that slug.
 */
export const attachApplicationRole = async <R>(
  result: ValidationResult<JobApplicationInput>,
  findRole: (jobSlug: string) => Promise<R | null | undefined>
): Promise<ValidationResult<JobApplicationInput & { role: R | null }>> => {
  if (!result.ok) return result;
  const role = await findRole(result.data.jobSlug);
  if (role === undefined) {
    return { ok: false, errors: [{ field: 'jobSlug', message: MESSAGES.JOB_ROLE_CLOSED }] };
  }
  return { ok: true, data: { ...result.data, role } };
};
