import { z } from 'zod';
import { ENQUIRY_TYPE_VALUES } from '../constants/enquiryConstants.js';
import { FIELD_LIMITS, VALIDATION_MESSAGES as MESSAGES } from '../constants/validationConstants.js';
import { consentSchema, countryCodeSchema, emailSchema, fullNameSchema, honeypotSchema, optionalCompanySchema, phoneNumberSchema, sourcePageSchema, subjectSchema, validateSubmission, } from './sharedFieldSchemas.js';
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
        .pipe(z
        .string()
        .min(FIELD_LIMITS.CONTACT_MESSAGE_MIN, MESSAGES.CONTACT_MESSAGE_LENGTH)
        .max(FIELD_LIMITS.CONTACT_MESSAGE_MAX, MESSAGES.CONTACT_MESSAGE_LENGTH)),
    consent: consentSchema,
    website: honeypotSchema,
    sourcePage: sourcePageSchema,
});
export const validateContactEnquiry = (body) => validateSubmission(contactEnquirySchema, body, 'required');
//# sourceMappingURL=contactEnquirySchema.js.map