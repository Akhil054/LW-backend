import { sql } from 'drizzle-orm';
import {
  bigint,
  check,
  index,
  integer,
  jsonb,
  smallint,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';
import {
  CUSTOMER_LIMITS,
  CUSTOMER_LOGO_TYPES,
  CUSTOMER_SLUG_PATTERN,
  type CustomerResultIcon,
} from '../constants/customer.constants.js';
import { PRODUCT_SLUGS } from '../constants/product.constants.js';
import { adminUsers } from './admin.schema.js';
import { inListCheck, lengthBetweenCheck, maxLengthCheck } from './checks.js';
import { bytea, timestamps } from './columns.js';
import { customerStatus, website } from './website.schema.js';

/** One card in a case study's "The results" section. */
export interface CustomerResult {
  title: string;
  description: string;
  icon: CustomerResultIcon;
}

const CUSTOMER = CUSTOMER_LIMITS;

const customerCountCheck = (name: string, countSql: string, min: number, max: number) =>
  check(name, sql.raw(`${countSql} between ${min} and ${max}`));

export const customers = website.table(
  'customers',
  {
    id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
    slug: text('slug').notNull().unique(),
    name: text('name').notNull(),
    industry: text('industry').notNull(),
    productSlug: text('product_slug').notNull(),
    outcome: text('outcome').notNull(),
    summary: text('summary').notNull(),
    challenge: text('challenge').array().notNull(),
    delivered: text('delivered').array().notNull(),
    results: jsonb('results').$type<CustomerResult[]>().notNull(),
    logoData: bytea('logo_data'),
    logoMimeType: text('logo_mime_type'),
    logoSizeBytes: integer('logo_size_bytes'),
    displayOrder: smallint('display_order').notNull().default(0),
    status: customerStatus('status').notNull().default('draft'),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    createdBy: bigint('created_by', { mode: 'number' }).references(() => adminUsers.id),
    updatedBy: bigint('updated_by', { mode: 'number' }).references(() => adminUsers.id),
    ...timestamps,
  },
  (table) => [
    check('customers_slug_format_check', sql.raw(`"slug" ~ '${CUSTOMER_SLUG_PATTERN}'`)),
    maxLengthCheck('customers_slug_length_check', table.slug, CUSTOMER.SLUG_MAX),
    lengthBetweenCheck(
      'customers_name_length_check',
      table.name,
      CUSTOMER.NAME_MIN,
      CUSTOMER.NAME_MAX
    ),
    lengthBetweenCheck(
      'customers_industry_length_check',
      table.industry,
      CUSTOMER.INDUSTRY_MIN,
      CUSTOMER.INDUSTRY_MAX
    ),
    inListCheck('customers_product_slug_check', table.productSlug, PRODUCT_SLUGS),
    lengthBetweenCheck(
      'customers_outcome_length_check',
      table.outcome,
      CUSTOMER.OUTCOME_MIN,
      CUSTOMER.OUTCOME_MAX
    ),
    lengthBetweenCheck(
      'customers_summary_length_check',
      table.summary,
      CUSTOMER.SUMMARY_MIN,
      CUSTOMER.SUMMARY_MAX
    ),
    customerCountCheck(
      'customers_challenge_count_check',
      'cardinality("challenge")',
      CUSTOMER.CHALLENGE_ITEMS_MIN,
      CUSTOMER.CHALLENGE_ITEMS_MAX
    ),
    customerCountCheck(
      'customers_delivered_count_check',
      'cardinality("delivered")',
      CUSTOMER.DELIVERED_ITEMS_MIN,
      CUSTOMER.DELIVERED_ITEMS_MAX
    ),
    check('customers_results_is_array_check', sql.raw(`jsonb_typeof("results") = 'array'`)),
    customerCountCheck(
      'customers_results_count_check',
      `jsonb_array_length(case when jsonb_typeof("results") = 'array' then "results" else '[]'::jsonb end)`,
      CUSTOMER.RESULTS_MIN,
      CUSTOMER.RESULTS_MAX
    ),
    check(
      'customers_logo_complete_check',
      sql.raw(
        `("logo_data" is null) = ("logo_mime_type" is null) and ` +
          `("logo_data" is null) = ("logo_size_bytes" is null)`
      )
    ),
    inListCheck('customers_logo_mime_type_check', table.logoMimeType, CUSTOMER_LOGO_TYPES),
    check(
      'customers_logo_size_check',
      sql.raw(
        `"logo_size_bytes" between 1 and ${CUSTOMER.LOGO_MAX_BYTES} and ` +
          `"logo_size_bytes" = octet_length("logo_data")`
      )
    ),
    check(
      'customers_display_order_check',
      sql.raw(`"display_order" between 0 and ${CUSTOMER.DISPLAY_ORDER_MAX}`)
    ),
    check(
      'customers_published_at_check',
      sql.raw(`"status" = 'draft' or "published_at" is not null`)
    ),
    index('customers_status_idx').on(table.status, table.displayOrder),
  ]
);

export type CustomerRow = typeof customers.$inferSelect;
export type NewCustomerRow = typeof customers.$inferInsert;
