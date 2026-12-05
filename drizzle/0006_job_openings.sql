-- Job openings managed in the admin panel (shown on the website's /careers page).
-- job_applications: the fixed role list is dropped; each application now records the opening
-- (job_opening_id, null for general applications and the retired sample roles) and the job
-- title at the time of applying. Existing rows are kept and get their title filled in.
-- Undo: drizzle/down/0006_job_openings.down.sql
CREATE TYPE "website"."employment_type" AS ENUM('full_time', 'internship');--> statement-breakpoint
CREATE TYPE "website"."job_opening_status" AS ENUM('draft', 'published', 'closed');--> statement-breakpoint
CREATE TYPE "website"."work_mode" AS ENUM('onsite', 'hybrid', 'remote');--> statement-breakpoint
CREATE TABLE "website"."job_openings" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "website"."job_openings_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"headline" text NOT NULL,
	"requirements" text[] NOT NULL,
	"responsibilities" text[] NOT NULL,
	"experience_min_years" smallint DEFAULT 0 NOT NULL,
	"experience_max_years" smallint,
	"employment_type" "website"."employment_type" NOT NULL,
	"work_mode" "website"."work_mode" NOT NULL,
	"location" text NOT NULL,
	"application_deadline" date,
	"status" "website"."job_opening_status" DEFAULT 'draft' NOT NULL,
	"published_at" timestamp with time zone,
	"created_by" bigint NOT NULL,
	"updated_by" bigint,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "job_openings_slug_unique" UNIQUE("slug"),
	CONSTRAINT "job_openings_slug_format_check" CHECK ("slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
	CONSTRAINT "job_openings_slug_length_check" CHECK (char_length("slug") <= 80),
	CONSTRAINT "job_openings_slug_not_general_check" CHECK ("slug" <> 'general'),
	CONSTRAINT "job_openings_title_length_check" CHECK (char_length("title") between 3 and 120),
	CONSTRAINT "job_openings_headline_length_check" CHECK (char_length("headline") between 10 and 300),
	CONSTRAINT "job_openings_location_length_check" CHECK (char_length("location") between 2 and 100),
	CONSTRAINT "job_openings_requirements_count_check" CHECK (cardinality("requirements") between 1 and 20),
	CONSTRAINT "job_openings_responsibilities_count_check" CHECK (cardinality("responsibilities") between 1 and 20),
	CONSTRAINT "job_openings_experience_check" CHECK ("experience_min_years" between 0 and 40 and ("experience_max_years" is null or "experience_max_years" between "experience_min_years" and 40)),
	CONSTRAINT "job_openings_published_at_check" CHECK ("status" = 'draft' or "published_at" is not null)
);
--> statement-breakpoint
ALTER TABLE "website"."job_applications" DROP CONSTRAINT "job_applications_job_slug_check";--> statement-breakpoint
ALTER TABLE "website"."job_applications" ADD COLUMN "job_opening_id" bigint;--> statement-breakpoint
-- Hand-edited: add job_title empty, fill it for existing rows, then make it required.
ALTER TABLE "website"."job_applications" ADD COLUMN "job_title" text;--> statement-breakpoint
UPDATE "website"."job_applications" SET "job_title" = CASE "job_slug"
	WHEN 'full-stack-developer' THEN 'Full Stack Developer'
	WHEN 'mobile-app-developer' THEN 'Mobile App Developer (Flutter/React Native)'
	WHEN 'qa-engineer' THEN 'QA Engineer'
	WHEN 'ui-ux-designer' THEN 'UI/UX Designer'
	WHEN 'general' THEN 'General application'
	ELSE initcap(replace("job_slug", '-', ' '))
END;--> statement-breakpoint
ALTER TABLE "website"."job_applications" ALTER COLUMN "job_title" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "website"."job_openings" ADD CONSTRAINT "job_openings_created_by_admin_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "website"."admin_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "website"."job_openings" ADD CONSTRAINT "job_openings_updated_by_admin_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "website"."admin_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "job_openings_status_idx" ON "website"."job_openings" USING btree ("status","application_deadline");--> statement-breakpoint
ALTER TABLE "website"."job_applications" ADD CONSTRAINT "job_applications_job_opening_id_job_openings_id_fk" FOREIGN KEY ("job_opening_id") REFERENCES "website"."job_openings"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "job_applications_job_opening_id_idx" ON "website"."job_applications" USING btree ("job_opening_id");--> statement-breakpoint
ALTER TABLE "website"."job_applications" ADD CONSTRAINT "job_applications_job_title_length_check" CHECK (char_length("job_title") <= 120);--> statement-breakpoint
ALTER TABLE "website"."job_applications" ADD CONSTRAINT "job_applications_general_has_no_opening_check" CHECK ("job_slug" <> 'general' or "job_opening_id" is null);--> statement-breakpoint
-- Hand-written: row-level security with no policies, like the other tables.
ALTER TABLE "website"."job_openings" ENABLE ROW LEVEL SECURITY;
