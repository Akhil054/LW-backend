import { sql } from 'drizzle-orm';
import { bigint, check, date, index, smallint, text, timestamp } from 'drizzle-orm/pg-core';
import {
  GENERAL_APPLICATION,
  JOB_OPENING_LIMITS,
  JOB_SLUG_PATTERN,
} from '../constants/career.constants.js';
import { adminUsers } from './admin.schema.js';
import { lengthBetweenCheck, maxLengthCheck } from './checks.js';
import { timestamps } from './columns.js';
import { employmentType, jobOpeningStatus, website, workMode } from './website.schema.js';

const LIMITS = JOB_OPENING_LIMITS;

const listSizeCheck = (name: string, column: { name: string }) =>
  check(
    name,
    sql.raw(
      `cardinality("${column.name}") between ${LIMITS.LIST_ITEMS_MIN} and ${LIMITS.LIST_ITEMS_MAX}`
    )
  );

export const jobOpenings = website.table(
  'job_openings',
  {
    id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
    slug: text('slug').notNull().unique(),
    title: text('title').notNull(),
    headline: text('headline').notNull(),
    requirements: text('requirements').array().notNull(),
    responsibilities: text('responsibilities').array().notNull(),
    experienceMinYears: smallint('experience_min_years').notNull().default(0),
    experienceMaxYears: smallint('experience_max_years'),
    employmentType: employmentType('employment_type').notNull(),
    workMode: workMode('work_mode').notNull(),
    location: text('location').notNull(),
    applicationDeadline: date('application_deadline', { mode: 'string' }),
    status: jobOpeningStatus('status').notNull().default('draft'),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    createdBy: bigint('created_by', { mode: 'number' })
      .notNull()
      .references(() => adminUsers.id),
    updatedBy: bigint('updated_by', { mode: 'number' }).references(() => adminUsers.id),
    ...timestamps,
  },
  (table) => [
    check('job_openings_slug_format_check', sql.raw(`"slug" ~ '${JOB_SLUG_PATTERN}'`)),
    maxLengthCheck('job_openings_slug_length_check', table.slug, LIMITS.SLUG_MAX),
    check('job_openings_slug_not_general_check', sql.raw(`"slug" <> '${GENERAL_APPLICATION}'`)),
    lengthBetweenCheck(
      'job_openings_title_length_check',
      table.title,
      LIMITS.TITLE_MIN,
      LIMITS.TITLE_MAX
    ),
    lengthBetweenCheck(
      'job_openings_headline_length_check',
      table.headline,
      LIMITS.HEADLINE_MIN,
      LIMITS.HEADLINE_MAX
    ),
    lengthBetweenCheck(
      'job_openings_location_length_check',
      table.location,
      LIMITS.LOCATION_MIN,
      LIMITS.LOCATION_MAX
    ),
    listSizeCheck('job_openings_requirements_count_check', table.requirements),
    listSizeCheck('job_openings_responsibilities_count_check', table.responsibilities),
    check(
      'job_openings_experience_check',
      sql.raw(
        `"experience_min_years" between 0 and ${LIMITS.EXPERIENCE_YEARS_MAX} and ` +
          `("experience_max_years" is null or "experience_max_years" between "experience_min_years" and ${LIMITS.EXPERIENCE_YEARS_MAX})`
      )
    ),
    check(
      'job_openings_published_at_check',
      sql.raw(`"status" = 'draft' or "published_at" is not null`)
    ),
    index('job_openings_status_idx').on(table.status, table.applicationDeadline),
  ]
);
