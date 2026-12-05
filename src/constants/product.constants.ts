export const PRODUCT_SLUGS = [
  'mobility-management-platform',
  'society-management-system',
  'business-management-platform',
  'smart-analytics-platform',
  'ai-automation-platform',
] as const;

export const SERVICE_SLUGS = [
  'custom-product-development',
  'web-application-development',
  'mobile-application-development',
  'cloud-devops',
  'ai-business-automation',
  'software-testing-qa',
  'ui-ux-design',
  'maintenance-technical-support',
] as const;

export const PRODUCT_NOT_SURE = 'not-sure';

export const DEMO_INTEREST_SLUGS = [...PRODUCT_SLUGS, ...SERVICE_SLUGS, PRODUCT_NOT_SURE] as const;
export type DemoInterestSlug = (typeof DEMO_INTEREST_SLUGS)[number];
