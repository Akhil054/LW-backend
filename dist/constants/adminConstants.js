export const ADMIN_ROLES = ['ADMIN', 'VIEWER'];
export const SUBMISSION_TYPES = ['DEMO', 'CONTACT', 'JOB'];
export const EMAIL_STATUSES = ['SENT', 'FAILED'];
export const ADMIN_LIMITS = {
    PAGE_SIZE_DEFAULT: 20,
    PAGE_SIZE_MAX: 50,
    SEARCH_MAX: 100,
    EXPORT_MAX_ROWS: 5000,
    LATEST_COUNT: 5,
    NOTE_MAX: 500,
    REPLY_SUBJECT_MIN: 3,
    REPLY_SUBJECT_MAX: 150,
    REPLY_BODY_MIN: 10,
    REPLY_BODY_MAX: 5000,
    EMAIL_ERROR_MAX: 500,
    PASSWORD_MIN: 12,
    SESSION_HOURS: 8,
    LOGIN_WINDOW_MINUTES: 15,
    LOGIN_MAX_ATTEMPTS: 5,
};
export const ADMIN_SESSION_COOKIE = 'lw_admin_session';
/** List sort keys; a leading "-" sorts descending. */
export const SORT_FIELDS = ['createdAt', 'fullName', 'referenceNo', 'status'];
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
};
/** Added under every admin reply (plain text; escaped for the HTML version). */
export const REPLY_SIGNATURE = [
    'Kind regards,',
    'Lead Wisdom Solutions',
    'contact@leadwisdoms.com',
];
//# sourceMappingURL=adminConstants.js.map