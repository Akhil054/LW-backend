-- Undo for 0004_admin_panel.sql. WARNING: deletes all admin users, replies and status history.
-- Statuses go back to text with the old check; a row in "rejected" must be changed first,
-- otherwise the old check fails and the whole rollback is cancelled (nothing changes).
-- Run with: npm run db:rollback -- 0004_admin_panel
ALTER TABLE "website"."demo_requests" DROP COLUMN "updated_by";
ALTER TABLE "website"."contact_enquiries" DROP COLUMN "updated_by";
ALTER TABLE "website"."job_applications" DROP COLUMN "updated_by";
DROP TABLE "website"."submission_status_history";
DROP TABLE "website"."submission_replies";
DROP TABLE "website"."admin_users";

ALTER TABLE "website"."demo_requests" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "website"."demo_requests" ALTER COLUMN "status" SET DATA TYPE text USING "status"::text;
ALTER TABLE "website"."demo_requests" ALTER COLUMN "status" SET DEFAULT 'new';
ALTER TABLE "website"."demo_requests" ADD CONSTRAINT "demo_requests_status_check" CHECK ("status" in ('new', 'contacted', 'closed'));
ALTER TABLE "website"."contact_enquiries" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "website"."contact_enquiries" ALTER COLUMN "status" SET DATA TYPE text USING "status"::text;
ALTER TABLE "website"."contact_enquiries" ALTER COLUMN "status" SET DEFAULT 'new';
ALTER TABLE "website"."contact_enquiries" ADD CONSTRAINT "contact_enquiries_status_check" CHECK ("status" in ('new', 'contacted', 'closed'));
ALTER TABLE "website"."job_applications" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "website"."job_applications" ALTER COLUMN "status" SET DATA TYPE text USING "status"::text;
ALTER TABLE "website"."job_applications" ALTER COLUMN "status" SET DEFAULT 'new';
ALTER TABLE "website"."job_applications" ADD CONSTRAINT "job_applications_status_check" CHECK ("status" in ('new', 'contacted', 'closed'));

DROP TYPE "website"."demo_request_status";
DROP TYPE "website"."contact_enquiry_status";
DROP TYPE "website"."job_application_status";
DROP TYPE "website"."submission_type";
DROP TYPE "website"."email_status";
DROP TYPE "website"."admin_role";
-- 1796291018261 is this migration's "when" in drizzle/meta/_journal.json.
DELETE FROM "drizzle"."__drizzle_migrations" WHERE "created_at" = 1796291018261;
