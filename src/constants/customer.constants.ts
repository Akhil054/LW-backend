export const CUSTOMER_STATUSES = ['draft', 'published', 'hidden'] as const;
export type CustomerStatus = (typeof CUSTOMER_STATUSES)[number];

export const CUSTOMER_LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;
export type CustomerLogoType = (typeof CUSTOMER_LOGO_TYPES)[number];

export const CUSTOMER_RESULT_ICONS = [
  'eye',
  'clock',
  'wrench',
  'receipt',
  'circleCheck',
  'smartphone',
  'boxes',
  'workflow',
  'trendingUp',
  'gauge',
  'calendarCheck',
  'fileText',
  'bot',
  'shieldCheck',
  'users',
  'zap',
] as const;
export type CustomerResultIcon = (typeof CUSTOMER_RESULT_ICONS)[number];

export const CUSTOMER_LIMITS = {
  SLUG_MAX: 80,
  NAME_MIN: 2,
  NAME_MAX: 100,
  INDUSTRY_MIN: 2,
  INDUSTRY_MAX: 80,
  OUTCOME_MIN: 10,
  OUTCOME_MAX: 200,
  SUMMARY_MIN: 10,
  SUMMARY_MAX: 400,
  CHALLENGE_ITEMS_MIN: 1,
  CHALLENGE_ITEMS_MAX: 5,
  DELIVERED_ITEMS_MIN: 1,
  DELIVERED_ITEMS_MAX: 12,
  RESULTS_MIN: 1,
  RESULTS_MAX: 6,
  CHALLENGE_ITEM_MAX: 600,
  DELIVERED_ITEM_MAX: 200,
  RESULT_TITLE_MAX: 80,
  RESULT_DESCRIPTION_MAX: 200,
  LOGO_MAX_BYTES: 524_288,
  DISPLAY_ORDER_MAX: 999,
} as const;

export const CUSTOMER_SLUG_PATTERN = '^[a-z0-9]+(-[a-z0-9]+)*$';

export const CUSTOMER_SLUG_BASE_MAX = 72;

export const CUSTOMER_DISPLAY_ORDER_STEP = 10;
