/**
 * Values accepted for `productSlug` on demo requests: the website's 5 sample products, its 8
 * services, and "not sure yet". Must match leadwisdom-website-web/src/config/products and
 * src/config/services (a sync test is added in Phase 3).
 */
export const PRODUCT_SLUGS = [
    'mobility-management-platform',
    'society-management-system',
    'business-management-platform',
    'smart-analytics-platform',
    'ai-automation-platform',
];
export const SERVICE_SLUGS = [
    'custom-product-development',
    'web-application-development',
    'mobile-application-development',
    'cloud-devops',
    'ai-business-automation',
    'software-testing-qa',
    'ui-ux-design',
    'maintenance-technical-support',
];
export const PRODUCT_NOT_SURE = 'not-sure';
export const DEMO_INTEREST_SLUGS = [...PRODUCT_SLUGS, ...SERVICE_SLUGS, PRODUCT_NOT_SURE];
//# sourceMappingURL=product.constants.js.map