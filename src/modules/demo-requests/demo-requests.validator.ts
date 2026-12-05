import { z } from 'zod';
import { DEMO_INTEREST_SLUGS } from '../../constants/product.constants.js';
import { FIELD_LIMITS } from '../../constants/validation.constants.js';
import { VALIDATION_MESSAGES as MESSAGES } from '../../constants/messages.constants.js';
import {
  consentSchema,
  emailSchema,
  fullNameSchema,
  honeypotSchema,
  optionalCountryCodeSchema,
  optionalPhoneNumberSchema,
  optionalText,
  requiredCompanySchema,
  sourcePageSchema,
  validateSubmission,
  type ValidationResult,
} from '../../common/validators/shared-fields.validator.js';
import { isRealIsoDate } from '../../common/helpers/date.helper.js';

const DAY_MS = 86_400_000;

const toUtcIsoDate = (date: Date): string => date.toISOString().slice(0, 10);

/**
 * Allowed preferred-date window. The browser checks "today … today + 365" in the visitor's own
 * time zone, so the server widens it by a day each side in UTC to never reject a valid visitor.
 */
export const getPreferredDateWindow = (now: Date) => ({
  min: toUtcIsoDate(new Date(now.getTime() - FIELD_LIMITS.PREFERRED_DATE_SLACK_DAYS * DAY_MS)),
  max: toUtcIsoDate(
    new Date(
      now.getTime() +
        (FIELD_LIMITS.PREFERRED_DATE_MAX_DAYS + FIELD_LIMITS.PREFERRED_DATE_SLACK_DAYS) * DAY_MS
    )
  ),
});

const preferredDateSchema = (now: Date) =>
  z.preprocess(
    (value) => (value === null || value === '' ? undefined : value),
    z
      .string({ error: MESSAGES.DATE_INVALID })
      .trim()
      .superRefine((value, ctx) => {
        if (!isRealIsoDate(value)) {
          ctx.addIssue({ code: 'custom', message: MESSAGES.DATE_INVALID });
          return;
        }
        const { min, max } = getPreferredDateWindow(now);
        if (value < min) ctx.addIssue({ code: 'custom', message: MESSAGES.DATE_PAST });
        else if (value > max) ctx.addIssue({ code: 'custom', message: MESSAGES.DATE_TOO_FAR });
      })
      .optional()
  );

export const createDemoRequestSchema = (now: Date = new Date()) =>
  z.object({
    fullName: fullNameSchema,
    companyName: requiredCompanySchema,
    workEmail: emailSchema(MESSAGES.BUSINESS_EMAIL_REQUIRED),
    productSlug: z.enum(DEMO_INTEREST_SLUGS, { error: MESSAGES.INTEREST_REQUIRED }),
    countryCode: optionalCountryCodeSchema,
    phoneNumber: optionalPhoneNumberSchema,
    preferredDate: preferredDateSchema(now),
    businessRequirements: optionalText(
      MESSAGES.BUSINESS_REQUIREMENTS_TOO_LONG,
      FIELD_LIMITS.BUSINESS_REQUIREMENTS_MAX
    ),
    additionalComments: optionalText(
      MESSAGES.ADDITIONAL_COMMENTS_TOO_LONG,
      FIELD_LIMITS.ADDITIONAL_COMMENTS_MAX
    ),
    consent: consentSchema,
    website: honeypotSchema,
    sourcePage: sourcePageSchema,
  });

export type DemoRequestInput = z.infer<ReturnType<typeof createDemoRequestSchema>>;

/** Request a Demo: the Contact Number is optional (PBI §4.9) but validated when given. */
export const validateDemoRequest = (
  body: unknown,
  now: Date = new Date()
): ValidationResult<DemoRequestInput> =>
  validateSubmission(createDemoRequestSchema(now), body, 'optional');
