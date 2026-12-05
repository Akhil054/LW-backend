/**
 * Mirrors leadwisdom-website-web/src/constants/validationConstants.ts so the server enforces the
 * same limits with the same wording the visitor already sees in the form. Keep them in sync.
 */
export const FIELD_LIMITS = {
    NAME_MIN: 2,
    NAME_MAX: 100,
    EMAIL_MAX: 254,
    COMPANY_MIN: 2,
    COMPANY_MAX: 150,
    BUSINESS_REQUIREMENTS_MAX: 2000,
    ADDITIONAL_COMMENTS_MAX: 1000,
    SUBJECT_MIN: 3,
    SUBJECT_MAX: 150,
    CONTACT_MESSAGE_MIN: 10,
    CONTACT_MESSAGE_MAX: 2000,
    PHONE_INTL_MIN: 6,
    PHONE_INTL_MAX: 14,
    PREFERRED_DATE_MAX_DAYS: 365,
    /** The browser checks dates in the visitor's time zone; allow one day either side in UTC. */
    PREFERRED_DATE_SLACK_DAYS: 1,
    RESUME_MAX_BYTES: 5_242_880,
    RESUME_FILE_NAME_MAX: 200,
    SOURCE_PAGE_MAX: 200,
    USER_AGENT_MAX: 300,
};
export const PATTERNS = {
    NAME: /^[\p{L}][\p{L} .'-]*$/u,
    PHONE_INDIA: /^[6-9]\d{9}$/,
    PHONE_INTL: new RegExp(`^\\d{${FIELD_LIMITS.PHONE_INTL_MIN},${FIELD_LIMITS.PHONE_INTL_MAX}}$`),
    PHONE_STRIP: /[\s().-]/g,
    ISO_DATE: /^\d{4}-\d{2}-\d{2}$/,
    SOURCE_PAGE: /^\/[^\s]*$/,
};
export const INDIA_COUNTRY_CODE = '+91';
export const VALIDATION_MESSAGES = {
    NAME_REQUIRED: 'Enter your full name.',
    NAME_LENGTH: `Name must be between ${FIELD_LIMITS.NAME_MIN} and ${FIELD_LIMITS.NAME_MAX} characters.`,
    NAME_PATTERN: 'Name can only contain letters, spaces, full stops, apostrophes and hyphens.',
    EMAIL_REQUIRED: 'Enter your email address.',
    BUSINESS_EMAIL_REQUIRED: 'Enter your business email address.',
    EMAIL_INVALID: 'Enter an email address in the correct format, like name@company.com.',
    EMAIL_TOO_LONG: `Email address must be ${FIELD_LIMITS.EMAIL_MAX} characters or fewer.`,
    COUNTRY_CODE_REQUIRED: 'Select a country code.',
    PHONE_REQUIRED: 'Enter your phone number.',
    PHONE_INDIA: 'Enter a 10-digit Indian mobile number starting with 6, 7, 8 or 9.',
    PHONE_INTL: `Enter a phone number with ${FIELD_LIMITS.PHONE_INTL_MIN} to ${FIELD_LIMITS.PHONE_INTL_MAX} digits.`,
    COMPANY_REQUIRED: 'Enter your company name.',
    COMPANY_LENGTH: `Company name must be between ${FIELD_LIMITS.COMPANY_MIN} and ${FIELD_LIMITS.COMPANY_MAX} characters.`,
    INTEREST_REQUIRED: 'Select the product or service you are interested in.',
    ENQUIRY_TYPE_REQUIRED: 'Select an enquiry type.',
    DATE_INVALID: 'Enter a real date.',
    DATE_PAST: 'Preferred date must be today or later.',
    DATE_TOO_FAR: 'Preferred date must be within the next 12 months.',
    MESSAGE_REQUIRED: 'Enter your message.',
    BUSINESS_REQUIREMENTS_TOO_LONG: `Business requirements must be ${FIELD_LIMITS.BUSINESS_REQUIREMENTS_MAX} characters or fewer.`,
    ADDITIONAL_COMMENTS_TOO_LONG: `Additional comments must be ${FIELD_LIMITS.ADDITIONAL_COMMENTS_MAX} characters or fewer.`,
    SUBJECT_REQUIRED: 'Enter a subject.',
    SUBJECT_LENGTH: `Subject must be between ${FIELD_LIMITS.SUBJECT_MIN} and ${FIELD_LIMITS.SUBJECT_MAX} characters.`,
    CONTACT_MESSAGE_LENGTH: `Message must be between ${FIELD_LIMITS.CONTACT_MESSAGE_MIN} and ${FIELD_LIMITS.CONTACT_MESSAGE_MAX} characters.`,
    CONSENT_REQUIRED: 'You must agree to the Privacy Policy before submitting.',
    RESUME_REQUIRED: 'Attach your resume.',
    RESUME_TYPE: 'Upload your resume as a PDF, DOC or DOCX file.',
    RESUME_TOO_LARGE: 'Your resume must be 5 MB or smaller.',
    JOB_ROLE_REQUIRED: 'Choose the role you are applying for.',
    JOB_ROLE_CLOSED: 'This role is no longer open. Choose another opening or send a general application.',
    // Server-only fields (not shown under a form field by the frontend).
    SOURCE_PAGE_INVALID: 'Source page must be a site path starting with "/".',
    HONEYPOT_INVALID: 'Invalid form submission.',
};
export const SUBMISSION_MESSAGES = {
    VALIDATION_FAILED: 'Please correct the highlighted fields.',
    DEMO_REQUEST_CREATED: 'Demo request received.',
    DEMO_REQUEST_DUPLICATE: 'We already have your request — our team will contact you shortly.',
    CONTACT_ENQUIRY_CREATED: 'Enquiry received.',
    JOB_APPLICATION_CREATED: 'Application received.',
};
//# sourceMappingURL=validationConstants.js.map