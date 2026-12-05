import { z } from 'zod';
import { DEMO_INTEREST_SLUGS } from '../../constants/product.constants.js';
import { FIELD_LIMITS, PATTERNS } from '../../constants/validation.constants.js';
import { VALIDATION_MESSAGES as MESSAGES } from '../../constants/messages.constants.js';
import { consentSchema, emailSchema, fullNameSchema, honeypotSchema, optionalCountryCodeSchema, optionalPhoneNumberSchema, optionalText, requiredCompanySchema, sourcePageSchema, validateSubmission, } from '../../common/validators/shared-fields.validator.js';
const DAY_MS = 86_400_000;
const toUtcIsoDate = (date) => date.toISOString().slice(0, 10);
export const isRealIsoDate = (value) => {
    if (!PATTERNS.ISO_DATE.test(value))
        return false;
    const [year, month, day] = value.split('-').map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    return (date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day);
};
/**
 * Allowed preferred-date window. The browser checks "today … today + 365" in the visitor's own
 * time zone, so the server widens it by a day each side in UTC to never reject a valid visitor.
 */
export const getPreferredDateWindow = (now) => ({
    min: toUtcIsoDate(new Date(now.getTime() - FIELD_LIMITS.PREFERRED_DATE_SLACK_DAYS * DAY_MS)),
    max: toUtcIsoDate(new Date(now.getTime() +
        (FIELD_LIMITS.PREFERRED_DATE_MAX_DAYS + FIELD_LIMITS.PREFERRED_DATE_SLACK_DAYS) * DAY_MS)),
});
const preferredDateSchema = (now) => z.preprocess((value) => (value === null || value === '' ? undefined : value), z
    .string({ error: MESSAGES.DATE_INVALID })
    .trim()
    .superRefine((value, ctx) => {
    if (!isRealIsoDate(value)) {
        ctx.addIssue({ code: 'custom', message: MESSAGES.DATE_INVALID });
        return;
    }
    const { min, max } = getPreferredDateWindow(now);
    if (value < min)
        ctx.addIssue({ code: 'custom', message: MESSAGES.DATE_PAST });
    else if (value > max)
        ctx.addIssue({ code: 'custom', message: MESSAGES.DATE_TOO_FAR });
})
    .optional());
export const createDemoRequestSchema = (now = new Date()) => z.object({
    fullName: fullNameSchema,
    companyName: requiredCompanySchema,
    workEmail: emailSchema(MESSAGES.BUSINESS_EMAIL_REQUIRED),
    productSlug: z.enum(DEMO_INTEREST_SLUGS, { error: MESSAGES.INTEREST_REQUIRED }),
    countryCode: optionalCountryCodeSchema,
    phoneNumber: optionalPhoneNumberSchema,
    preferredDate: preferredDateSchema(now),
    businessRequirements: optionalText(MESSAGES.BUSINESS_REQUIREMENTS_TOO_LONG, FIELD_LIMITS.BUSINESS_REQUIREMENTS_MAX),
    additionalComments: optionalText(MESSAGES.ADDITIONAL_COMMENTS_TOO_LONG, FIELD_LIMITS.ADDITIONAL_COMMENTS_MAX),
    consent: consentSchema,
    website: honeypotSchema,
    sourcePage: sourcePageSchema,
});
/** Request a Demo: the Contact Number is optional (PBI §4.9) but validated when given. */
export const validateDemoRequest = (body, now = new Date()) => validateSubmission(createDemoRequestSchema(now), body, 'optional');
//# sourceMappingURL=submissions.demo-request.validator.js.map