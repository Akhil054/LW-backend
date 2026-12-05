import { sql } from 'drizzle-orm';
import { bigint, check, customType, date, index, integer, smallint, text, timestamp, } from 'drizzle-orm/pg-core';
import { GENERAL_APPLICATION, JOB_OPENING_LIMITS, JOB_SLUG_PATTERN, RESUME_TYPES, } from '../constants/career.constants.js';
import { COUNTRY_CODE_VALUES, ENQUIRY_TYPE_VALUES } from '../constants/enquiry.constants.js';
import { INITIAL_STATUS } from '../constants/reference.constants.js';
import { FIELD_LIMITS } from '../constants/validation.constants.js';
import { adminUsers } from './admin.schema.js';
import { companyLengthCheck, inListCheck, lengthBetweenCheck, maxLengthCheck, personChecks, phonePairCheck, } from './checks.js';
import { contactEnquiryStatus, demoRequestStatus, employmentType, jobApplicationStatus, jobOpeningStatus, website, workMode, } from './website.schema.js';
// drizzle-kit and the typed client read every table from this one module.
export * from './admin.schema.js';
export { contactEnquiryStatus, demoRequestStatus, employmentType, jobApplicationStatus, jobOpeningStatus, website, workMode, };
/** Sequences behind the public reference numbers (LW-DR-0001, LW-CE-0001, …). */
export const demoRequestRefSeq = website.sequence('demo_request_ref_seq', { startWith: 1 });
export const contactEnquiryRefSeq = website.sequence('contact_enquiry_ref_seq', { startWith: 1 });
export const jobApplicationRefSeq = website.sequence('job_application_ref_seq', { startWith: 1 });
/** PostgreSQL bytea, read and written as a Node Buffer. */
const bytea = customType({
    dataType: () => 'bytea',
});
/**
 * `website.format_reference(prefix, n)` is created in the first migration: it zero-pads to at
 * least 4 digits and never truncates (LW-DR-0007, LW-DR-12345).
 */
const referenceDefault = (prefix, sequence) => sql.raw(`website.format_reference('${prefix}', nextval('website.${sequence}'))`);
const timestamps = {
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
        .notNull()
        .defaultNow()
        .$onUpdate(() => new Date()),
};
const submissionMeta = {
    consentAt: timestamp('consent_at', { withTimezone: true }).notNull(),
    sourcePage: text('source_page').notNull(),
    /** Salted SHA-256 of the client IP, for abuse checks. Raw IPs are never stored. */
    ipHash: text('ip_hash'),
    userAgent: text('user_agent'),
    /** The admin who last changed the status (null until an admin acts). */
    updatedBy: bigint('updated_by', { mode: 'number' }).references(() => adminUsers.id),
};
export const demoRequests = website.table('demo_requests', {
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
}, (table) => [
    phonePairCheck('demo_requests', table.countryCode, table.phoneNumber),
    ...personChecks('demo_requests', { ...table, email: table.workEmail }),
    companyLengthCheck('demo_requests', table.companyName),
    inListCheck('demo_requests_country_code_check', table.countryCode, COUNTRY_CODE_VALUES),
    maxLengthCheck('demo_requests_business_requirements_length_check', table.businessRequirements, FIELD_LIMITS.BUSINESS_REQUIREMENTS_MAX),
    maxLengthCheck('demo_requests_additional_comments_length_check', table.additionalComments, FIELD_LIMITS.ADDITIONAL_COMMENTS_MAX),
    index('demo_requests_created_at_idx').on(table.createdAt.desc()),
    index('demo_requests_status_idx').on(table.status),
    index('demo_requests_duplicate_idx').on(sql `lower(${table.workEmail})`, table.productSlug, table.createdAt.desc()),
]);
export const contactEnquiries = website.table('contact_enquiries', {
    id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
    referenceNo: text('reference_no')
        .notNull()
        .unique()
        .default(referenceDefault('LW-CE-', 'contact_enquiry_ref_seq')),
    fullName: text('full_name').notNull(),
    email: text('email').notNull(),
    countryCode: text('country_code').notNull(),
    phoneNumber: text('phone_number').notNull(),
    companyName: text('company_name'),
    enquiryType: text('enquiry_type', { enum: ENQUIRY_TYPE_VALUES }).notNull(),
    subject: text('subject').notNull(),
    message: text('message').notNull(),
    status: contactEnquiryStatus('status').notNull().default(INITIAL_STATUS),
    ...submissionMeta,
    ...timestamps,
}, (table) => [
    inListCheck('contact_enquiries_enquiry_type_check', table.enquiryType, ENQUIRY_TYPE_VALUES),
    lengthBetweenCheck('contact_enquiries_subject_length_check', table.subject, FIELD_LIMITS.SUBJECT_MIN, FIELD_LIMITS.SUBJECT_MAX),
    ...personChecks('contact_enquiries', table),
    companyLengthCheck('contact_enquiries', table.companyName),
    lengthBetweenCheck('contact_enquiries_message_length_check', table.message, FIELD_LIMITS.CONTACT_MESSAGE_MIN, FIELD_LIMITS.CONTACT_MESSAGE_MAX),
    index('contact_enquiries_created_at_idx').on(table.createdAt.desc()),
    index('contact_enquiries_status_idx').on(table.status),
]);
const LIMITS = JOB_OPENING_LIMITS;
/** Number of bullet points in a list column. */
const listSizeCheck = (name, column) => check(name, sql.raw(`cardinality("${column.name}") between ${LIMITS.LIST_ITEMS_MIN} and ${LIMITS.LIST_ITEMS_MAX}`));
/**
 * Openings shown on the website's /careers page, created in the admin panel (migration 0006).
 * Only `published` openings whose deadline has not passed are public. An opening that has
 * applications cannot be deleted (the applications' foreign key), only closed.
 */
export const jobOpenings = website.table('job_openings', {
    id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
    /** The URL id and the `jobSlug` the apply form sends, e.g. full-stack-developer. */
    slug: text('slug').notNull().unique(),
    title: text('title').notNull(),
    /** One-line objective shown on the collapsed card. */
    headline: text('headline').notNull(),
    requirements: text('requirements').array().notNull(),
    responsibilities: text('responsibilities').array().notNull(),
    experienceMinYears: smallint('experience_min_years').notNull().default(0),
    /** Null means "min years or more" (e.g. 5+ years). */
    experienceMaxYears: smallint('experience_max_years'),
    employmentType: employmentType('employment_type').notNull(),
    workMode: workMode('work_mode').notNull(),
    location: text('location').notNull(),
    /** Last day to apply (inclusive). Null means open until an admin closes it. */
    applicationDeadline: date('application_deadline', { mode: 'string' }),
    status: jobOpeningStatus('status').notNull().default('draft'),
    /** First time it was published; kept when it is closed and reopened. */
    publishedAt: timestamp('published_at', { withTimezone: true }),
    createdBy: bigint('created_by', { mode: 'number' })
        .notNull()
        .references(() => adminUsers.id),
    updatedBy: bigint('updated_by', { mode: 'number' }).references(() => adminUsers.id),
    ...timestamps,
}, (table) => [
    check('job_openings_slug_format_check', sql.raw(`"slug" ~ '${JOB_SLUG_PATTERN}'`)),
    maxLengthCheck('job_openings_slug_length_check', table.slug, LIMITS.SLUG_MAX),
    check('job_openings_slug_not_general_check', sql.raw(`"slug" <> '${GENERAL_APPLICATION}'`)),
    lengthBetweenCheck('job_openings_title_length_check', table.title, LIMITS.TITLE_MIN, LIMITS.TITLE_MAX),
    lengthBetweenCheck('job_openings_headline_length_check', table.headline, LIMITS.HEADLINE_MIN, LIMITS.HEADLINE_MAX),
    lengthBetweenCheck('job_openings_location_length_check', table.location, LIMITS.LOCATION_MIN, LIMITS.LOCATION_MAX),
    listSizeCheck('job_openings_requirements_count_check', table.requirements),
    listSizeCheck('job_openings_responsibilities_count_check', table.responsibilities),
    check('job_openings_experience_check', sql.raw(`"experience_min_years" between 0 and ${LIMITS.EXPERIENCE_YEARS_MAX} and ` +
        `("experience_max_years" is null or "experience_max_years" between "experience_min_years" and ${LIMITS.EXPERIENCE_YEARS_MAX})`)),
    check('job_openings_published_at_check', sql.raw(`"status" = 'draft' or "published_at" is not null`)),
    index('job_openings_status_idx').on(table.status, table.applicationDeadline),
]);
export const jobApplications = website.table('job_applications', {
    id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
    referenceNo: text('reference_no')
        .notNull()
        .unique()
        .default(referenceDefault('LW-JA-', 'job_application_ref_seq')),
    fullName: text('full_name').notNull(),
    email: text('email').notNull(),
    countryCode: text('country_code').notNull(),
    phoneNumber: text('phone_number').notNull(),
    /** The opening's slug when applied for, or `general`. Kept if the opening is renamed. */
    jobSlug: text('job_slug').notNull(),
    /** The opening applied for; null for a general application and for the retired samples. */
    jobOpeningId: bigint('job_opening_id', { mode: 'number' }).references(() => jobOpenings.id),
    /** The opening's title when applied for, so later edits never change an application. */
    jobTitle: text('job_title').notNull(),
    resumeFileName: text('resume_file_name').notNull(),
    resumeMimeType: text('resume_mime_type').notNull(),
    resumeSizeBytes: integer('resume_size_bytes').notNull(),
    resumeData: bytea('resume_data').notNull(),
    status: jobApplicationStatus('status').notNull().default(INITIAL_STATUS),
    ...submissionMeta,
    ...timestamps,
}, (table) => [
    maxLengthCheck('job_applications_job_title_length_check', table.jobTitle, LIMITS.TITLE_MAX),
    check('job_applications_general_has_no_opening_check', sql.raw(`"job_slug" <> '${GENERAL_APPLICATION}' or "job_opening_id" is null`)),
    inListCheck('job_applications_resume_mime_type_check', table.resumeMimeType, Object.values(RESUME_TYPES)),
    check('job_applications_resume_size_check', sql.raw(`"resume_size_bytes" between 1 and ${FIELD_LIMITS.RESUME_MAX_BYTES}`)),
    maxLengthCheck('job_applications_resume_file_name_length_check', table.resumeFileName, FIELD_LIMITS.RESUME_FILE_NAME_MAX),
    ...personChecks('job_applications', table),
    index('job_applications_created_at_idx').on(table.createdAt.desc()),
    index('job_applications_status_idx').on(table.status),
    index('job_applications_job_opening_id_idx').on(table.jobOpeningId),
]);
//# sourceMappingURL=schema.js.map