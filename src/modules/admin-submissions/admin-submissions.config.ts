import type { RequestHandler } from 'express';
import type { AnyPgColumn, PgTable } from 'drizzle-orm/pg-core';
import type { SubmissionType } from '../../constants/admin.constants.js';
import type { SubmissionApiName } from '../../constants/api.constants.js';
import { ENQUIRY_TYPE_VALUES } from '../../constants/enquiry.constants.js';
import { DEMO_INTEREST_SLUGS } from '../../constants/product.constants.js';
import {
  CONTACT_ENQUIRY_STATUSES,
  DEMO_REQUEST_STATUSES,
  JOB_APPLICATION_STATUSES,
} from '../../constants/reference.constants.js';
import { contactEnquiries, demoRequests, jobApplications } from '../../database/schema.js';

export interface SubmissionTypeConfig {
  path: 'demo-requests' | 'contact-enquiries' | 'job-applications';
  apiName: SubmissionApiName;
  type: SubmissionType;
  label: string;
  table: PgTable;
  statuses: readonly [string, ...string[]];
  category: {
    param: 'productSlug' | 'enquiryType' | 'jobSlug';
    label: string;
    column: AnyPgColumn;
    values: readonly string[] | null;
  };
  columns: {
    id: AnyPgColumn;
    referenceNo: AnyPgColumn;
    fullName: AnyPgColumn;
    email: AnyPgColumn;
    company: AnyPgColumn | null;
    countryCode: AnyPgColumn;
    phoneNumber: AnyPgColumn;
    status: AnyPgColumn;
    createdAt: AnyPgColumn;
    updatedAt: AnyPgColumn;
    updatedBy: AnyPgColumn;
  };
}

/** A request handler for one form's endpoint (each form gets its own instance). */
export type SubmissionHandler = (config: SubmissionTypeConfig) => RequestHandler;

export const HIDDEN_DETAIL_COLUMNS = ['ipHash', 'userAgent', 'sourcePage', 'resumeData'];

const shared = (table: typeof demoRequests | typeof contactEnquiries | typeof jobApplications) => ({
  id: table.id,
  referenceNo: table.referenceNo,
  fullName: table.fullName,
  countryCode: table.countryCode,
  phoneNumber: table.phoneNumber,
  status: table.status,
  createdAt: table.createdAt,
  updatedAt: table.updatedAt,
  updatedBy: table.updatedBy,
});

export const SUBMISSION_TYPE_CONFIGS: readonly SubmissionTypeConfig[] = [
  {
    path: 'demo-requests',
    apiName: { one: 'demo_request', many: 'demo_requests' },
    type: 'DEMO',
    label: 'Request a Demo',
    table: demoRequests,
    statuses: DEMO_REQUEST_STATUSES,
    category: {
      param: 'productSlug',
      label: 'Interest',
      column: demoRequests.productSlug,
      values: DEMO_INTEREST_SLUGS,
    },
    columns: {
      ...shared(demoRequests),
      email: demoRequests.workEmail,
      company: demoRequests.companyName,
    },
  },
  {
    path: 'contact-enquiries',
    apiName: { one: 'contact_enquiry', many: 'contact_enquiries' },
    type: 'CONTACT',
    label: 'Contact Us',
    table: contactEnquiries,
    statuses: CONTACT_ENQUIRY_STATUSES,
    category: {
      param: 'enquiryType',
      label: 'Enquiry type',
      column: contactEnquiries.enquiryType,
      values: ENQUIRY_TYPE_VALUES,
    },
    columns: {
      ...shared(contactEnquiries),
      email: contactEnquiries.email,
      company: contactEnquiries.companyName,
    },
  },
  {
    path: 'job-applications',
    apiName: { one: 'job_application', many: 'job_applications' },
    type: 'JOB',
    label: 'Careers application',
    table: jobApplications,
    statuses: JOB_APPLICATION_STATUSES,
    category: {
      param: 'jobSlug',
      label: 'Role',
      column: jobApplications.jobSlug,
      values: null,
    },
    columns: { ...shared(jobApplications), email: jobApplications.email, company: null },
  },
];
