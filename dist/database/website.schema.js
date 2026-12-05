import { pgSchema } from 'drizzle-orm/pg-core';
import { EMPLOYMENT_TYPES, JOB_OPENING_STATUSES, WORK_MODES, } from '../constants/career.constants.js';
import { CONTACT_ENQUIRY_STATUSES, DEMO_REQUEST_STATUSES, JOB_APPLICATION_STATUSES, } from '../constants/reference.constants.js';
/**
 * All tables live in the `website` schema, NOT `public`. Supabase auto-exposes `public` through
 * its REST API with the anon key; `website` is not exposed, and every table also has row-level
 * security enabled with no policies (see the migrations). Only the backend's own connection
 * (the table owner) can read or write.
 */
export const website = pgSchema('website');
/** Workflow status of each form (PostgreSQL enums in the website schema). */
export const demoRequestStatus = website.enum('demo_request_status', DEMO_REQUEST_STATUSES);
export const contactEnquiryStatus = website.enum('contact_enquiry_status', CONTACT_ENQUIRY_STATUSES);
export const jobApplicationStatus = website.enum('job_application_status', JOB_APPLICATION_STATUSES);
/** Job openings managed in the admin panel (migration 0006). */
export const jobOpeningStatus = website.enum('job_opening_status', JOB_OPENING_STATUSES);
export const employmentType = website.enum('employment_type', EMPLOYMENT_TYPES);
export const workMode = website.enum('work_mode', WORK_MODES);
//# sourceMappingURL=website.schema.js.map