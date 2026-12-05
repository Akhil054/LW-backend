CREATE SEQUENCE "website"."job_application_ref_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1;--> statement-breakpoint
CREATE TABLE "website"."job_applications" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "website"."job_applications_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"reference_no" text DEFAULT website.format_reference('LW-JA-', nextval('website.job_application_ref_seq')) NOT NULL,
	"full_name" text NOT NULL,
	"email" text NOT NULL,
	"country_code" text NOT NULL,
	"phone_number" text NOT NULL,
	"job_slug" text NOT NULL,
	"resume_file_name" text NOT NULL,
	"resume_mime_type" text NOT NULL,
	"resume_size_bytes" integer NOT NULL,
	"resume_data" "bytea" NOT NULL,
	"consent_at" timestamp with time zone NOT NULL,
	"source_page" text NOT NULL,
	"status" text DEFAULT 'new' NOT NULL,
	"ip_hash" text,
	"user_agent" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "job_applications_reference_no_unique" UNIQUE("reference_no"),
	CONSTRAINT "job_applications_status_check" CHECK ("status" in ('new', 'contacted', 'closed')),
	CONSTRAINT "job_applications_job_slug_check" CHECK ("job_slug" in ('full-stack-developer', 'mobile-app-developer', 'qa-engineer', 'ui-ux-designer', 'general')),
	CONSTRAINT "job_applications_resume_mime_type_check" CHECK ("resume_mime_type" in ('application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')),
	CONSTRAINT "job_applications_resume_size_check" CHECK ("resume_size_bytes" between 1 and 5242880),
	CONSTRAINT "job_applications_resume_file_name_length_check" CHECK (char_length("resume_file_name") <= 200)
);
--> statement-breakpoint
CREATE INDEX "job_applications_created_at_idx" ON "website"."job_applications" USING btree ("created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "job_applications_status_idx" ON "website"."job_applications" USING btree ("status");--> statement-breakpoint
-- Hand-written: row-level security with no policies, like the other tables (only the backend role can read).
ALTER TABLE "website"."job_applications" ENABLE ROW LEVEL SECURITY;
