export const REFERENCE_PREFIXES = {
  DEMO_REQUEST: 'LW-DR-',
  CONTACT_ENQUIRY: 'LW-CE-',
  JOB_APPLICATION: 'LW-JA-',
} as const;

export const DEMO_REQUEST_STATUSES = ['new', 'contacted', 'closed', 'rejected'] as const;
export const CONTACT_ENQUIRY_STATUSES = ['new', 'contacted', 'closed'] as const;
export const JOB_APPLICATION_STATUSES = ['new', 'contacted', 'closed', 'rejected'] as const;

/** Every submission starts here; a sent reply moves it to CONTACTED_STATUS. */
export const INITIAL_STATUS = 'new';
export const CONTACTED_STATUS = 'contacted';

/** A demo request with the same email and product/service inside this window is a duplicate. */
export const DUPLICATE_WINDOW_HOURS = {
  DEMO_REQUEST: 24,
} as const;
