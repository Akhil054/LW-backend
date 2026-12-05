import { bigint, index, text } from 'drizzle-orm/pg-core';
import { ENQUIRY_TYPE_VALUES } from '../constants/enquiry.constants.js';
import { INITIAL_STATUS } from '../constants/reference.constants.js';
import { FIELD_LIMITS } from '../constants/validation.constants.js';
import { companyLengthCheck, inListCheck, lengthBetweenCheck, personChecks } from './checks.js';
import { referenceDefault, submissionMeta, timestamps } from './columns.js';
import { contactEnquiryStatus, website } from './website.schema.js';

export const contactEnquiryRefSeq = website.sequence('contact_enquiry_ref_seq', { startWith: 1 });

export const contactEnquiries = website.table(
  'contact_enquiries',
  {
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
  },
  (table) => [
    inListCheck('contact_enquiries_enquiry_type_check', table.enquiryType, ENQUIRY_TYPE_VALUES),
    lengthBetweenCheck(
      'contact_enquiries_subject_length_check',
      table.subject,
      FIELD_LIMITS.SUBJECT_MIN,
      FIELD_LIMITS.SUBJECT_MAX
    ),
    ...personChecks('contact_enquiries', table),
    companyLengthCheck('contact_enquiries', table.companyName),
    lengthBetweenCheck(
      'contact_enquiries_message_length_check',
      table.message,
      FIELD_LIMITS.CONTACT_MESSAGE_MIN,
      FIELD_LIMITS.CONTACT_MESSAGE_MAX
    ),
    index('contact_enquiries_created_at_idx').on(table.createdAt.desc()),
    index('contact_enquiries_status_idx').on(table.status),
  ]
);

export type ContactEnquiryRow = typeof contactEnquiries.$inferSelect;
export type NewContactEnquiryRow = typeof contactEnquiries.$inferInsert;
