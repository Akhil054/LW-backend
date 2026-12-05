-- Undo for 0006_job_openings.sql. WARNING: deletes every job opening created in the admin panel.
-- Applications are kept, but they lose job_title and job_opening_id. An application for a
-- role outside the old fixed list fails the restored check, and then the whole rollback is
-- cancelled (nothing changes): delete or re-point those applications first.
-- Run with: npm run db:rollback -- 0006_job_openings
ALTER TABLE "website"."job_applications" DROP CONSTRAINT "job_applications_general_has_no_opening_check";
ALTER TABLE "website"."job_applications" DROP CONSTRAINT "job_applications_job_title_length_check";
DROP INDEX "website"."job_applications_job_opening_id_idx";
ALTER TABLE "website"."job_applications" DROP COLUMN "job_opening_id";
ALTER TABLE "website"."job_applications" DROP COLUMN "job_title";
ALTER TABLE "website"."job_applications" ADD CONSTRAINT "job_applications_job_slug_check" CHECK ("job_slug" in ('full-stack-developer', 'mobile-app-developer', 'qa-engineer', 'ui-ux-designer', 'general'));
DROP TABLE "website"."job_openings";
DROP TYPE "website"."job_opening_status";
DROP TYPE "website"."work_mode";
DROP TYPE "website"."employment_type";
-- 1796360041353 is this migration's "when" in drizzle/meta/_journal.json.
DELETE FROM "drizzle"."__drizzle_migrations" WHERE "created_at" = 1796360041353;
