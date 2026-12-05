/**
 * The whole database schema in one import. drizzle-kit (drizzle.config.ts) and the typed client
 * (client.ts) read every table from this module, and the rest of the code imports tables from
 * here too. The definitions live in one file per area:
 *
 *   website.schema.ts            the `website` Postgres schema and the status enums
 *   admin.schema.ts              admin users, replies, status history, list views
 *   demo-requests.schema.ts      Request a Demo form
 *   contact-enquiries.schema.ts  Contact Us form
 *   job-applications.schema.ts   careers application form
 *   job-openings.schema.ts       job openings (the Careers page)
 *   customers.schema.ts          customers and their case studies
 *
 * Shared pieces: columns.ts (bytea, created/updated timestamps, the form tables' reference-number
 * default and common submission columns) and checks.ts (CHECK helpers).
 */
export * from './website.schema.js';
export * from './admin.schema.js';
export * from './demo-requests.schema.js';
export * from './contact-enquiries.schema.js';
export * from './job-applications.schema.js';
export * from './job-openings.schema.js';
export * from './customers.schema.js';
