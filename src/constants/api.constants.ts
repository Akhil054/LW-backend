export const API_PREFIX = '/api/v1';

export const API_ROUTES = {
  HEALTH: '/health',
  DEMO_REQUESTS: '/demo-requests',
  CONTACT_ENQUIRIES: '/contact-enquiries',
  JOB_APPLICATIONS: '/job-applications',
  /** The website's open jobs (public). */
  LIST_OPEN_JOBS: '/jobs/list_open_jobs',
  /** The website's published customers and case studies (public). */
  LIST_PUBLISHED_CUSTOMERS: '/customers/list_published_customers',
  /** A published customer's logo image (public), by the customer's slug. */
  GET_PUBLISHED_CUSTOMER_LOGO: '/customers/get_customer_logo/:slug',
  ADMIN: '/admin',
} as const;

/** Admin sign-in, dashboard and resume endpoints, under /api/v1/admin. Each URL names its action. */
export const ADMIN_ROUTES = {
  LOGIN_ADMIN: '/auth/login_admin',
  LOGOUT_ADMIN: '/auth/logout_admin',
  GET_CURRENT_ADMIN: '/auth/get_current_admin',
  GET_DASHBOARD_SUMMARY: '/dashboard/get_dashboard_summary',
  /** ?view=1 opens a PDF in the browser instead of downloading it. */
  DOWNLOAD_RESUME: '/job-applications/download_resume/:id',
} as const;

/** How one form's records are named in its URLs, e.g. demo_request / demo_requests. */
export interface SubmissionApiName {
  one: string;
  many: string;
}

/**
 * The endpoints every form has, under /api/v1/admin/{path}, e.g. for Request a Demo:
 * /demo-requests/list_demo_requests, /demo-requests/get_demo_request/:id, …
 */
export const submissionRoutesFor = (path: string, { one, many }: SubmissionApiName) => ({
  LIST: `/${path}/list_${many}`,
  EXPORT_CSV: `/${path}/export_${many}_csv`,
  GET: `/${path}/get_${one}/:id`,
  MARK_SEEN: `/${path}/mark_${many}_seen`,
  CHANGE_STATUS: `/${path}/change_${one}_status/:id`,
  SEND_REPLY: `/${path}/send_${one}_reply/:id`,
  RETRY_REPLY: `/${path}/retry_${one}_reply/:id/:replyId`,
});

/**
 * Admin job-opening endpoints, under /api/v1/admin. Each URL names its action; `:id` is the
 * opening's numeric id.
 */
export const JOB_OPENING_ROUTES = {
  LIST_JOB_OPENINGS: '/job-openings/list_job_openings',
  GET_JOB_OPENING: '/job-openings/get_job_opening/:id',
  CREATE_JOB_OPENING: '/job-openings/create_job_opening',
  UPDATE_JOB_OPENING: '/job-openings/update_job_opening/:id',
  CHANGE_JOB_OPENING_STATUS: '/job-openings/change_job_opening_status/:id',
  DELETE_JOB_OPENING: '/job-openings/delete_job_opening/:id',
} as const;

/**
 * Admin customer endpoints, under /api/v1/admin. Each URL names its action; `:id` is the
 * customer's numeric id.
 */
export const CUSTOMER_ROUTES = {
  LIST_CUSTOMERS: '/customers/list_customers',
  GET_CUSTOMER: '/customers/get_customer/:id',
  CREATE_CUSTOMER: '/customers/create_customer',
  UPDATE_CUSTOMER: '/customers/update_customer/:id',
  CHANGE_CUSTOMER_STATUS: '/customers/change_customer_status/:id',
  /** The logo is sent on its own (Base64 JSON), so the other endpoints keep the small body limit. */
  UPLOAD_CUSTOMER_LOGO: '/customers/upload_customer_logo/:id',
  REMOVE_CUSTOMER_LOGO: '/customers/remove_customer_logo/:id',
  /** Any customer's logo, drafts included, for the admin panel's preview. */
  GET_CUSTOMER_LOGO: '/customers/get_customer_logo/:id',
  DELETE_CUSTOMER: '/customers/delete_customer/:id',
} as const;

export const REQUEST_LIMITS = {
  BODY_MAX: '10kb',
  /** Job applications carry a Base64 resume (≤5 MB → ~6.7 MB encoded) plus the form fields. */
  JOB_APPLICATION_BODY_MAX: '7mb',
  /** Admin replies carry up to 5000 characters (up to ~20 KB in UTF-8). */
  ADMIN_BODY_MAX: '64kb',
  /** A customer logo upload: a Base64 logo (≤512 KB → ~700 KB encoded). */
  CUSTOMER_LOGO_BODY_MAX: '1mb',
} as const;

/** Browsers and CDNs may reuse the public job list this long; the website refreshes it too. */
export const PUBLIC_JOBS_MAX_AGE_SECONDS = 60;

/** Browsers and CDNs may reuse the public customer list this long; the website refreshes it too. */
export const PUBLIC_CUSTOMERS_MAX_AGE_SECONDS = 60;

/**
 * Browsers may reuse a public logo this long. The website adds the logo's version (?v=) to the
 * URL, so a replaced logo is fetched again straight away.
 */
export const PUBLIC_CUSTOMER_LOGO_MAX_AGE_SECONDS = 86_400;
