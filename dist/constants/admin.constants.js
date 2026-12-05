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
/** Added under every admin reply (plain text; escaped for the HTML version). */
export const REPLY_SIGNATURE = [
    'Kind regards,',
    'Lead Wisdom Solutions',
    'contact@leadwisdoms.com',
];
//# sourceMappingURL=admin.constants.js.map