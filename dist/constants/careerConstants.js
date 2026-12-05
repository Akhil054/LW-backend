/** The `jobSlug` of an application not tied to an opening. No opening may use this slug. */
export const GENERAL_APPLICATION = 'general';
export const GENERAL_APPLICATION_TITLE = 'General application';
/** Accepted resume formats: extension → the MIME type stored with the file. */
export const RESUME_TYPES = {
    pdf: 'application/pdf',
    doc: 'application/msword',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};
/** Job openings managed in the admin panel (PostgreSQL enums, migration 0006). */
export const JOB_OPENING_STATUSES = ['draft', 'published', 'closed'];
export const EMPLOYMENT_TYPES = ['full_time', 'internship'];
export const WORK_MODES = ['onsite', 'hybrid', 'remote'];
/** Limits shared by the database checks (migration 0006) and the API's validation. */
export const JOB_OPENING_LIMITS = {
    SLUG_MAX: 80,
    TITLE_MIN: 3,
    TITLE_MAX: 120,
    HEADLINE_MIN: 10,
    HEADLINE_MAX: 300,
    LOCATION_MIN: 2,
    LOCATION_MAX: 100,
    /** Bullet points per list (requirements, responsibilities). */
    LIST_ITEMS_MIN: 1,
    LIST_ITEMS_MAX: 20,
    /** Characters per bullet point: checked by the API only (a CHECK cannot look inside an array). */
    LIST_ITEM_MAX: 300,
    EXPERIENCE_YEARS_MAX: 40,
};
/** Lowercase words joined by single hyphens, e.g. full-stack-developer. */
export const JOB_SLUG_PATTERN = '^[a-z0-9]+(-[a-z0-9]+)*$';
/** Slugs made from titles stop here, leaving room for a "-2" suffix within SLUG_MAX. */
export const JOB_SLUG_BASE_MAX = 72;
/**
 * Deadlines are calendar days in India: an opening stays open through its deadline day
 * (Indian time) and disappears from the website the day after.
 */
export const JOB_DEADLINE_TIME_ZONE = 'Asia/Kolkata';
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
};
//# sourceMappingURL=careerConstants.js.map