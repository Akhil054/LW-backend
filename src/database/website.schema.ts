import { pgSchema } from 'drizzle-orm/pg-core';
import {
  EMPLOYMENT_TYPES,
  JOB_OPENING_STATUSES,
  WORK_MODES,
} from '../constants/career.constants.js';
import { CUSTOMER_STATUSES } from '../constants/customer.constants.js';
import {
  CONTACT_ENQUIRY_STATUSES,
  DEMO_REQUEST_STATUSES,
  JOB_APPLICATION_STATUSES,
} from '../constants/reference.constants.js';

export const website = pgSchema('website');

export const demoRequestStatus = website.enum('demo_request_status', DEMO_REQUEST_STATUSES);
export const contactEnquiryStatus = website.enum(
  'contact_enquiry_status',
  CONTACT_ENQUIRY_STATUSES
);
export const jobApplicationStatus = website.enum(
  'job_application_status',
  JOB_APPLICATION_STATUSES
);

export const jobOpeningStatus = website.enum('job_opening_status', JOB_OPENING_STATUSES);
export const employmentType = website.enum('employment_type', EMPLOYMENT_TYPES);
export const workMode = website.enum('work_mode', WORK_MODES);

export const customerStatus = website.enum('customer_status', CUSTOMER_STATUSES);
