export const ENQUIRY_TYPE_VALUES = [
  'PRODUCT_ENQUIRY',
  'CUSTOM_PRODUCT_DEVELOPMENT',
  'TECHNOLOGY_SERVICES',
  'BUSINESS_COLLABORATION',
  'TECHNICAL_SUPPORT',
  'CAREER_OPPORTUNITIES',
  'OTHER',
] as const;
export type EnquiryType = (typeof ENQUIRY_TYPE_VALUES)[number];

export const COUNTRY_CODE_VALUES = [
  '+91',
  '+33',
  '+1',
  '+44',
  '+971',
  '+61',
  '+65',
  '+49',
] as const;
export type CountryCode = (typeof COUNTRY_CODE_VALUES)[number];
