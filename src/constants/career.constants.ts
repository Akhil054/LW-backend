/** The `jobSlug` of an application not tied to an opening. No opening may use this slug. */
export const GENERAL_APPLICATION = 'general';
export const GENERAL_APPLICATION_TITLE = 'General application';

/** Accepted resume formats: extension → the MIME type stored with the file. */
export const RESUME_TYPES = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
} as const;
export type ResumeExtension = keyof typeof RESUME_TYPES;

/** Job openings managed in the admin panel (PostgreSQL enums, migration 0006). */
export const JOB_OPENING_STATUSES = ['draft', 'published', 'closed'] as const;
export type JobOpeningStatus = (typeof JOB_OPENING_STATUSES)[number];
export const EMPLOYMENT_TYPES = ['full_time', 'internship'] as const;
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];
export const WORK_MODES = ['onsite', 'hybrid', 'remote'] as const;
export type WorkMode = (typeof WORK_MODES)[number];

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
} as const;

/** Lowercase words joined by single hyphens, e.g. full-stack-developer. */
export const JOB_SLUG_PATTERN = '^[a-z0-9]+(-[a-z0-9]+)*$';

/** Slugs made from titles stop here, leaving room for a "-2" suffix within SLUG_MAX. */
export const JOB_SLUG_BASE_MAX = 72;

/**
 * Deadlines are calendar days in India: an opening stays open through its deadline day
 * (Indian time) and disappears from the website the day after.
 */
export const JOB_DEADLINE_TIME_ZONE = 'Asia/Kolkata';
