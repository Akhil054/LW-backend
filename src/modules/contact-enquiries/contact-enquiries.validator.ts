import { z } from 'zod';
import { ENQUIRY_TYPE_VALUES } from '../../constants/enquiry.constants.js';
import { FIELD_LIMITS } from '../../constants/validation.constants.js';
import { VALIDATION_MESSAGES as MESSAGES } from '../../constants/messages.constants.js';
import {
  consentSchema,
  countryCodeSchema,
  emailSchema,
  fullNameSchema,
  honeypotSchema,
  optionalCompanySchema,
  phoneNumberSchema,
  sourcePageSchema,
  subjectSchema,
  validateSubmission,
  type ValidationResult,
} from '../../common/validators/shared-fields.validator.js';

export const contactEnquirySchema = z.object({
  fullName: fullNameSchema,
  email: emailSchema(MESSAGES.EMAIL_REQUIRED),
  countryCode: countryCodeSchema,
  phoneNumber: phoneNumberSchema,
  companyName: optionalCompanySchema,
  enquiryType: z.enum(ENQUIRY_TYPE_VALUES, { error: MESSAGES.ENQUIRY_TYPE_REQUIRED }),
  subject: subjectSchema,
  message: z
    .string({ error: MESSAGES.MESSAGE_REQUIRED })
    .trim()
    .min(1, MESSAGES.MESSAGE_REQUIRED)
    .pipe(
      z
        .string()
        .min(FIELD_LIMITS.CONTACT_MESSAGE_MIN, MESSAGES.CONTACT_MESSAGE_LENGTH)
        .max(FIELD_LIMITS.CONTACT_MESSAGE_MAX, MESSAGES.CONTACT_MESSAGE_LENGTH)
    ),
  consent: consentSchema,
  website: honeypotSchema,
  sourcePage: sourcePageSchema,
});

export type ContactEnquiryInput = z.infer<typeof contactEnquirySchema>;

export const validateContactEnquiry = (body: unknown): ValidationResult<ContactEnquiryInput> =>
  validateSubmission(contactEnquirySchema, body, 'required');
