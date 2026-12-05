import { ADMIN_LIMITS } from './admin.constants.js';
import { JOB_OPENING_LIMITS } from './career.constants.js';
import { CUSTOMER_LIMITS } from './customer.constants.js';
import { FIELD_LIMITS } from './validation.constants.js';

/**
 * Every message the API sends to the website and the admin panel, in one place.
 * VALIDATION_MESSAGES must stay word-for-word the same as the website's own
 * (leadwisdom-website-web/src/constants/validationConstants.ts); test/frontendSync.test.ts checks it.
 */

/** General API responses. */
export const API_MESSAGES = {
  OK: 'ok',
  NOT_FOUND: 'The requested resource was not found.',
  BAD_JSON: 'The request body is not valid JSON.',
  PAYLOAD_TOO_LARGE: 'The request body is too large.',
  UNSUPPORTED_MEDIA_TYPE: 'Requests must be sent as application/json.',
  SERVER_ERROR: 'Something went wrong on our side. Please try again later.',
  DATABASE_UNAVAILABLE: 'The database is unavailable.',
  RATE_LIMITED: 'Too many submissions. Please wait a few minutes and try again.',
} as const;

/** Field errors for the website's forms. */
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
  JOB_ROLE_CLOSED:
    'This role is no longer open. Choose another opening or send a general application.',
  // Server-only fields (not shown under a form field by the frontend).
  SOURCE_PAGE_INVALID: 'Source page must be a site path starting with "/".',
  HONEYPOT_INVALID: 'Invalid form submission.',
} as const;

export const SUBMISSION_MESSAGES = {
  VALIDATION_FAILED: 'Please correct the highlighted fields.',
  DEMO_REQUEST_CREATED: 'Demo request received.',
  DEMO_REQUEST_DUPLICATE: 'We already have your request — our team will contact you shortly.',
  CONTACT_ENQUIRY_CREATED: 'Enquiry received.',
  JOB_APPLICATION_CREATED: 'Application received.',
} as const;

/** Admin panel: sign-in, lists, statuses and replies. */
export const ADMIN_MESSAGES = {
  SIGNED_IN: 'Signed in.',
  SIGNED_OUT: 'Signed out.',
  STATUS_CHANGED: 'Status updated.',
  REPLY_SENT: 'Reply sent.',
  REPLY_FAILED: 'The reply was saved, but the email could not be sent.',
  INVALID_LOGIN: 'Invalid email or password.',
  UNAUTHENTICATED: 'Please sign in.',
  FORBIDDEN: 'You do not have permission to do this.',
  ORIGIN_REJECTED: 'Request origin not allowed.',
  TOO_MANY_LOGINS: 'Too many sign-in attempts. Please try again in 15 minutes.',
  NOT_FOUND: 'Submission not found.',
  REPLY_NOT_FOUND: 'Reply not found.',
  REPLY_ALREADY_SENT: 'This reply has already been sent.',
  INVALID_INPUT: 'Please correct the highlighted fields.',
  STATUS_UNCHANGED: 'The submission already has this status.',
  AUTO_CONTACTED_NOTE: 'Status set automatically after a reply was sent.',
  EMAIL_INVALID: 'Enter a valid email address.',
  PASSWORD_REQUIRED: 'Enter your password.',
  STATUS_INVALID: 'Choose a valid status.',
  NOTE_TOO_LONG: `Note must be ${ADMIN_LIMITS.NOTE_MAX} characters or fewer.`,
  REPLY_SUBJECT_LENGTH: `Subject must be between ${ADMIN_LIMITS.REPLY_SUBJECT_MIN} and ${ADMIN_LIMITS.REPLY_SUBJECT_MAX} characters.`,
  REPLY_BODY_LENGTH: `Message must be between ${ADMIN_LIMITS.REPLY_BODY_MIN} and ${ADMIN_LIMITS.REPLY_BODY_MAX} characters.`,
  DATE_INVALID: 'Enter a date as YYYY-MM-DD.',
} as const;

/** Admins pick a status; publishing needs a deadline of today or later (or none). */
export const JOB_OPENING_MESSAGES = {
  NOT_FOUND: 'Job opening not found.',
  CREATED: 'Job opening created.',
  UPDATED: 'Job opening updated.',
  DELETED: 'Job opening deleted.',
  STATUS_CHANGED: 'Job opening status updated.',
  STATUS_UNCHANGED: 'The job opening already has this status.',
  HAS_APPLICATIONS: 'This opening has applications, so it cannot be deleted. Close it instead.',
  TITLE_LENGTH: `Title must be between ${JOB_OPENING_LIMITS.TITLE_MIN} and ${JOB_OPENING_LIMITS.TITLE_MAX} characters.`,
  HEADLINE_LENGTH: `Headline must be between ${JOB_OPENING_LIMITS.HEADLINE_MIN} and ${JOB_OPENING_LIMITS.HEADLINE_MAX} characters.`,
  LOCATION_LENGTH: `Location must be between ${JOB_OPENING_LIMITS.LOCATION_MIN} and ${JOB_OPENING_LIMITS.LOCATION_MAX} characters.`,
  LIST_COUNT: `Add between ${JOB_OPENING_LIMITS.LIST_ITEMS_MIN} and ${JOB_OPENING_LIMITS.LIST_ITEMS_MAX} points.`,
  LIST_ITEM_LENGTH: `Each point must be ${JOB_OPENING_LIMITS.LIST_ITEM_MAX} characters or fewer.`,
  EXPERIENCE_MIN: `Minimum experience must be a whole number of years from 0 to ${JOB_OPENING_LIMITS.EXPERIENCE_YEARS_MAX}.`,
  EXPERIENCE_MAX: `Maximum experience must be a whole number of years, at least the minimum and at most ${JOB_OPENING_LIMITS.EXPERIENCE_YEARS_MAX}.`,
  EMPLOYMENT_TYPE: 'Choose full-time or internship.',
  WORK_MODE: 'Choose on-site, hybrid or remote.',
  STATUS_INVALID: 'Choose draft, published or closed.',
  DEADLINE_INVALID: 'Enter the deadline as a real date (YYYY-MM-DD).',
  DEADLINE_PAST: 'To publish, set a deadline of today or later, or leave it empty.',
} as const;

/** Admin customer (portfolio + case study) responses and field errors. */
export const CUSTOMER_MESSAGES = {
  NOT_FOUND: 'Customer not found.',
  LOGO_NOT_FOUND: 'This customer has no logo.',
  CREATED: 'Customer created.',
  UPDATED: 'Customer updated.',
  DELETED: 'Customer deleted.',
  STATUS_CHANGED: 'Customer status updated.',
  STATUS_UNCHANGED: 'The customer already has this status.',
  LOGO_UPLOADED: 'Logo uploaded.',
  LOGO_REMOVED: 'Logo removed.',
  PUBLISHED_CANNOT_DELETE: 'This customer is on the website. Hide it first, then delete it.',
  NAME_LENGTH: `Name must be between ${CUSTOMER_LIMITS.NAME_MIN} and ${CUSTOMER_LIMITS.NAME_MAX} characters.`,
  INDUSTRY_LENGTH: `Category must be between ${CUSTOMER_LIMITS.INDUSTRY_MIN} and ${CUSTOMER_LIMITS.INDUSTRY_MAX} characters.`,
  PRODUCT_INVALID: 'Choose one of our products.',
  OUTCOME_LENGTH: `Short description must be between ${CUSTOMER_LIMITS.OUTCOME_MIN} and ${CUSTOMER_LIMITS.OUTCOME_MAX} characters.`,
  SUMMARY_LENGTH: `Case study summary must be between ${CUSTOMER_LIMITS.SUMMARY_MIN} and ${CUSTOMER_LIMITS.SUMMARY_MAX} characters.`,
  CHALLENGE_COUNT: `Add between ${CUSTOMER_LIMITS.CHALLENGE_ITEMS_MIN} and ${CUSTOMER_LIMITS.CHALLENGE_ITEMS_MAX} challenge paragraphs.`,
  CHALLENGE_ITEM_LENGTH: `Each challenge paragraph must be ${CUSTOMER_LIMITS.CHALLENGE_ITEM_MAX} characters or fewer.`,
  DELIVERED_COUNT: `Add between ${CUSTOMER_LIMITS.DELIVERED_ITEMS_MIN} and ${CUSTOMER_LIMITS.DELIVERED_ITEMS_MAX} delivered points.`,
  DELIVERED_ITEM_LENGTH: `Each delivered point must be ${CUSTOMER_LIMITS.DELIVERED_ITEM_MAX} characters or fewer.`,
  RESULTS_COUNT: `Add between ${CUSTOMER_LIMITS.RESULTS_MIN} and ${CUSTOMER_LIMITS.RESULTS_MAX} results.`,
  RESULT_TITLE_LENGTH: `Each result title must be between 1 and ${CUSTOMER_LIMITS.RESULT_TITLE_MAX} characters.`,
  RESULT_DESCRIPTION_LENGTH: `Each result description must be between 1 and ${CUSTOMER_LIMITS.RESULT_DESCRIPTION_MAX} characters.`,
  RESULT_ICON_INVALID: 'Choose an icon from the list.',
  DISPLAY_ORDER_INVALID: `Display order must be a whole number from 0 to ${CUSTOMER_LIMITS.DISPLAY_ORDER_MAX}.`,
  STATUS_INVALID: 'Choose draft, published or hidden.',
  LOGO_REQUIRED: 'Choose a logo file.',
  LOGO_TYPE: 'The logo must be a PNG, JPEG or WebP image.',
  LOGO_TOO_LARGE: `The logo must be ${CUSTOMER_LIMITS.LOGO_MAX_BYTES / 1024} KB or smaller.`,
} as const;
