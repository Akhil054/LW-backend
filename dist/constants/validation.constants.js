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
//# sourceMappingURL=validation.constants.js.map