export const API_PREFIX = '/api/v1';
export const API_ROUTES = {
    HEALTH: '/health',
    DEMO_REQUESTS: '/demo-requests',
    CONTACT_ENQUIRIES: '/contact-enquiries',
    JOB_APPLICATIONS: '/job-applications',
    JOBS: '/jobs',
    ADMIN: '/admin',
};
export const HTTP_STATUS = {
    OK: 200,
    CREATED: 201,
    BAD_REQUEST: 400,
    UNAUTHORIZED: 401,
    FORBIDDEN: 403,
    NOT_FOUND: 404,
    CONFLICT: 409,
    PAYLOAD_TOO_LARGE: 413,
    UNSUPPORTED_MEDIA_TYPE: 415,
    TOO_MANY_REQUESTS: 429,
    INTERNAL_SERVER_ERROR: 500,
    SERVICE_UNAVAILABLE: 503,
};
export const REQUEST_LIMITS = {
    BODY_MAX: '10kb',
    /** Job applications carry a Base64 resume (≤5 MB → ~6.7 MB encoded) plus the form fields. */
    JOB_APPLICATION_BODY_MAX: '7mb',
    /** Admin replies carry up to 5000 characters (up to ~20 KB in UTF-8). */
    ADMIN_BODY_MAX: '64kb',
};
/** Browsers and CDNs may reuse the public job list this long; the website refreshes it too. */
export const PUBLIC_JOBS_MAX_AGE_SECONDS = 60;
export const API_MESSAGES = {
    OK: 'ok',
    NOT_FOUND: 'The requested resource was not found.',
    BAD_JSON: 'The request body is not valid JSON.',
    PAYLOAD_TOO_LARGE: 'The request body is too large.',
    UNSUPPORTED_MEDIA_TYPE: 'Requests must be sent as application/json.',
    SERVER_ERROR: 'Something went wrong on our side. Please try again later.',
    DATABASE_UNAVAILABLE: 'The database is unavailable.',
    RATE_LIMITED: 'Too many submissions. Please wait a few minutes and try again.',
};
//# sourceMappingURL=apiConstants.js.map