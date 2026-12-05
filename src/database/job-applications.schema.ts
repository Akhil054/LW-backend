import { sql } from 'drizzle-orm';
import { bigint, check, index, integer, text } from 'drizzle-orm/pg-core';
import {
  GENERAL_APPLICATION,
  JOB_OPENING_LIMITS,
  RESUME_TYPES,
} from '../constants/career.constants.js';
import { INITIAL_STATUS } from '../constants/reference.constants.js';
import { FIELD_LIMITS } from '../constants/validation.constants.js';
import { inListCheck, maxLengthCheck, personChecks } from './checks.js';
import { bytea, referenceDefault, submissionMeta, timestamps } from './columns.js';
import { jobOpenings } from './job-openings.schema.js';
import { jobApplicationStatus, website } from './website.schema.js';

export const jobApplicationRefSeq = website.sequence('job_application_ref_seq', { startWith: 1 });

export const jobApplications = website.table(
  'job_applications',
  {
    id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
    referenceNo: text('reference_no')
      .notNull()
      .unique()
      .default(referenceDefault('LW-JA-', 'job_application_ref_seq')),
    fullName: text('full_name').notNull(),
    email: text('email').notNull(),
    countryCode: text('country_code').notNull(),
    phoneNumber: text('phone_number').notNull(),
    jobSlug: text('job_slug').notNull(),
    jobOpeningId: bigint('job_opening_id', { mode: 'number' }).references(() => jobOpenings.id),
    jobTitle: text('job_title').notNull(),
    resumeFileName: text('resume_file_name').notNull(),
    resumeMimeType: text('resume_mime_type').notNull(),
    resumeSizeBytes: integer('resume_size_bytes').notNull(),
    resumeData: bytea('resume_data').notNull(),
    status: jobApplicationStatus('status').notNull().default(INITIAL_STATUS),
    ...submissionMeta,
    ...timestamps,
  },
  (table) => [
    maxLengthCheck(
      'job_applications_job_title_length_check',
      table.jobTitle,
      JOB_OPENING_LIMITS.TITLE_MAX
    ),
    check(
      'job_applications_general_has_no_opening_check',
      sql.raw(`"job_slug" <> '${GENERAL_APPLICATION}' or "job_opening_id" is null`)
    ),
    inListCheck(
      'job_applications_resume_mime_type_check',
      table.resumeMimeType,
      Object.values(RESUME_TYPES)
    ),
    check(
      'job_applications_resume_size_check',
      sql.raw(`"resume_size_bytes" between 1 and ${FIELD_LIMITS.RESUME_MAX_BYTES}`)
    ),
    maxLengthCheck(
      'job_applications_resume_file_name_length_check',
      table.resumeFileName,
      FIELD_LIMITS.RESUME_FILE_NAME_MAX
    ),
    ...personChecks('job_applications', table),
    index('job_applications_created_at_idx').on(table.createdAt.desc()),
    index('job_applications_status_idx').on(table.status),
    index('job_applications_job_opening_id_idx').on(table.jobOpeningId),
  ]
);
