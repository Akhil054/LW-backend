import { sql } from 'drizzle-orm';
import { bigint, date, index, text } from 'drizzle-orm/pg-core';
import { COUNTRY_CODE_VALUES } from '../constants/enquiry.constants.js';
import { INITIAL_STATUS } from '../constants/reference.constants.js';
import { FIELD_LIMITS } from '../constants/validation.constants.js';
import {
  companyLengthCheck,
  inListCheck,
  maxLengthCheck,
  personChecks,
  phonePairCheck,
} from './checks.js';
import { referenceDefault, submissionMeta, timestamps } from './columns.js';
import { demoRequestStatus, website } from './website.schema.js';

export const demoRequestRefSeq = website.sequence('demo_request_ref_seq', { startWith: 1 });

export const demoRequests = website.table(
  'demo_requests',
  {
    id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
    referenceNo: text('reference_no')
      .notNull()
      .unique()
      .default(referenceDefault('LW-DR-', 'demo_request_ref_seq')),
    fullName: text('full_name').notNull(),
    workEmail: text('work_email').notNull(),
    countryCode: text('country_code'),
    phoneNumber: text('phone_number'),
    companyName: text('company_name').notNull(),
    productSlug: text('product_slug').notNull(),
    preferredDate: date('preferred_date', { mode: 'string' }),
    businessRequirements: text('business_requirements'),
    additionalComments: text('additional_comments'),
    status: demoRequestStatus('status').notNull().default(INITIAL_STATUS),
    ...submissionMeta,
    ...timestamps,
  },
  (table) => [
    phonePairCheck('demo_requests', table.countryCode, table.phoneNumber),
    ...personChecks('demo_requests', { ...table, email: table.workEmail }),
    companyLengthCheck('demo_requests', table.companyName),
    inListCheck('demo_requests_country_code_check', table.countryCode, COUNTRY_CODE_VALUES),
    maxLengthCheck(
      'demo_requests_business_requirements_length_check',
      table.businessRequirements,
      FIELD_LIMITS.BUSINESS_REQUIREMENTS_MAX
    ),
    maxLengthCheck(
      'demo_requests_additional_comments_length_check',
      table.additionalComments,
      FIELD_LIMITS.ADDITIONAL_COMMENTS_MAX
    ),
    index('demo_requests_created_at_idx').on(table.createdAt.desc()),
    index('demo_requests_status_idx').on(table.status),
    index('demo_requests_duplicate_idx').on(
      sql`lower(${table.workEmail})`,
      table.productSlug,
      table.createdAt.desc()
    ),
  ]
);

export type DemoRequestRow = typeof demoRequests.$inferSelect;
export type NewDemoRequestRow = typeof demoRequests.$inferInsert;
