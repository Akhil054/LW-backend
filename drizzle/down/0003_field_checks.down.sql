-- Undo for 0003_field_checks.sql: drops the 13 field checks and removes the migration's
-- record, so `npm run db:migrate` can apply it again later. Data is not touched.
-- Run in one transaction, e.g. `npm run db:rollback -- 0003_field_checks`.
ALTER TABLE "website"."contact_enquiries" DROP CONSTRAINT IF EXISTS "contact_enquiries_full_name_length_check";
ALTER TABLE "website"."contact_enquiries" DROP CONSTRAINT IF EXISTS "contact_enquiries_email_length_check";
ALTER TABLE "website"."contact_enquiries" DROP CONSTRAINT IF EXISTS "contact_enquiries_phone_number_digits_check";
ALTER TABLE "website"."contact_enquiries" DROP CONSTRAINT IF EXISTS "contact_enquiries_company_name_length_check";
ALTER TABLE "website"."contact_enquiries" DROP CONSTRAINT IF EXISTS "contact_enquiries_message_length_check";
ALTER TABLE "website"."demo_requests" DROP CONSTRAINT IF EXISTS "demo_requests_full_name_length_check";
ALTER TABLE "website"."demo_requests" DROP CONSTRAINT IF EXISTS "demo_requests_email_length_check";
ALTER TABLE "website"."demo_requests" DROP CONSTRAINT IF EXISTS "demo_requests_phone_number_digits_check";
ALTER TABLE "website"."demo_requests" DROP CONSTRAINT IF EXISTS "demo_requests_company_name_length_check";
ALTER TABLE "website"."demo_requests" DROP CONSTRAINT IF EXISTS "demo_requests_country_code_check";
ALTER TABLE "website"."job_applications" DROP CONSTRAINT IF EXISTS "job_applications_full_name_length_check";
ALTER TABLE "website"."job_applications" DROP CONSTRAINT IF EXISTS "job_applications_email_length_check";
ALTER TABLE "website"."job_applications" DROP CONSTRAINT IF EXISTS "job_applications_phone_number_digits_check";
-- 1796285556181 is this migration's "when" in drizzle/meta/_journal.json.
DELETE FROM "drizzle"."__drizzle_migrations" WHERE "created_at" = 1796285556181;
