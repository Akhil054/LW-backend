-- Admin panel: admin_users, submission_replies, submission_status_history; per-form status
-- enums (existing values kept: new/contacted/closed, plus "rejected" for demo and careers);
-- updated_by on the 3 form tables. Undo: drizzle/down/0004_admin_panel.down.sql
CREATE TYPE "website"."contact_enquiry_status" AS ENUM('new', 'contacted', 'closed');--> statement-breakpoint
CREATE TYPE "website"."demo_request_status" AS ENUM('new', 'contacted', 'closed', 'rejected');--> statement-breakpoint
CREATE TYPE "website"."job_application_status" AS ENUM('new', 'contacted', 'closed', 'rejected');--> statement-breakpoint
CREATE TYPE "website"."admin_role" AS ENUM('ADMIN', 'VIEWER');--> statement-breakpoint
CREATE TYPE "website"."email_status" AS ENUM('SENT', 'FAILED');--> statement-breakpoint
CREATE TYPE "website"."submission_type" AS ENUM('DEMO', 'CONTACT', 'JOB');--> statement-breakpoint
CREATE TABLE "website"."admin_users" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "website"."admin_users_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"name" text NOT NULL,
	"email" text NOT NULL,
	"password_hash" text NOT NULL,
	"role" "website"."admin_role" DEFAULT 'VIEWER' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"last_login_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" bigint,
	CONSTRAINT "admin_users_email_unique" UNIQUE("email"),
	CONSTRAINT "admin_users_email_lowercase_check" CHECK ("email" = lower("email"))
);
--> statement-breakpoint
CREATE TABLE "website"."submission_replies" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "website"."submission_replies_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"submission_type" "website"."submission_type" NOT NULL,
	"submission_id" bigint NOT NULL,
	"subject" text NOT NULL,
	"body" text NOT NULL,
	"sent_to" text NOT NULL,
	"sent_by" bigint NOT NULL,
	"email_status" "website"."email_status" NOT NULL,
	"email_error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "submission_replies_subject_length_check" CHECK (char_length("subject") between 3 and 150),
	CONSTRAINT "submission_replies_body_length_check" CHECK (char_length("body") between 10 and 5000)
);
--> statement-breakpoint
CREATE TABLE "website"."submission_status_history" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "website"."submission_status_history_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"submission_type" "website"."submission_type" NOT NULL,
	"submission_id" bigint NOT NULL,
	"from_status" text NOT NULL,
	"to_status" text NOT NULL,
	"note" text,
	"changed_by" bigint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "submission_status_history_note_length_check" CHECK (char_length("note") <= 500)
);
--> statement-breakpoint
ALTER TABLE "website"."contact_enquiries" DROP CONSTRAINT "contact_enquiries_status_check";--> statement-breakpoint
ALTER TABLE "website"."demo_requests" DROP CONSTRAINT "demo_requests_status_check";--> statement-breakpoint
ALTER TABLE "website"."job_applications" DROP CONSTRAINT "job_applications_status_check";--> statement-breakpoint
-- Hand-edited order: the text default must go before the type change, then comes back as the enum.
ALTER TABLE "website"."contact_enquiries" ALTER COLUMN "status" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "website"."contact_enquiries" ALTER COLUMN "status" SET DATA TYPE "website"."contact_enquiry_status" USING "status"::"website"."contact_enquiry_status";--> statement-breakpoint
ALTER TABLE "website"."contact_enquiries" ALTER COLUMN "status" SET DEFAULT 'new'::"website"."contact_enquiry_status";--> statement-breakpoint
-- Hand-edited order: the text default must go before the type change, then comes back as the enum.
ALTER TABLE "website"."demo_requests" ALTER COLUMN "status" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "website"."demo_requests" ALTER COLUMN "status" SET DATA TYPE "website"."demo_request_status" USING "status"::"website"."demo_request_status";--> statement-breakpoint
ALTER TABLE "website"."demo_requests" ALTER COLUMN "status" SET DEFAULT 'new'::"website"."demo_request_status";--> statement-breakpoint
-- Hand-edited order: the text default must go before the type change, then comes back as the enum.
ALTER TABLE "website"."job_applications" ALTER COLUMN "status" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "website"."job_applications" ALTER COLUMN "status" SET DATA TYPE "website"."job_application_status" USING "status"::"website"."job_application_status";--> statement-breakpoint
ALTER TABLE "website"."job_applications" ALTER COLUMN "status" SET DEFAULT 'new'::"website"."job_application_status";--> statement-breakpoint
ALTER TABLE "website"."contact_enquiries" ADD COLUMN "updated_by" bigint;--> statement-breakpoint
ALTER TABLE "website"."demo_requests" ADD COLUMN "updated_by" bigint;--> statement-breakpoint
ALTER TABLE "website"."job_applications" ADD COLUMN "updated_by" bigint;--> statement-breakpoint
ALTER TABLE "website"."admin_users" ADD CONSTRAINT "admin_users_updated_by_admin_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "website"."admin_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "website"."submission_replies" ADD CONSTRAINT "submission_replies_sent_by_admin_users_id_fk" FOREIGN KEY ("sent_by") REFERENCES "website"."admin_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "website"."submission_status_history" ADD CONSTRAINT "submission_status_history_changed_by_admin_users_id_fk" FOREIGN KEY ("changed_by") REFERENCES "website"."admin_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "submission_replies_submission_idx" ON "website"."submission_replies" USING btree ("submission_type","submission_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "submission_status_history_submission_idx" ON "website"."submission_status_history" USING btree ("submission_type","submission_id","created_at" DESC NULLS LAST);--> statement-breakpoint
ALTER TABLE "website"."contact_enquiries" ADD CONSTRAINT "contact_enquiries_updated_by_admin_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "website"."admin_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "website"."demo_requests" ADD CONSTRAINT "demo_requests_updated_by_admin_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "website"."admin_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "website"."job_applications" ADD CONSTRAINT "job_applications_updated_by_admin_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "website"."admin_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
-- Hand-written: row-level security with no policies, like the other tables.
ALTER TABLE "website"."admin_users" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "website"."submission_replies" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "website"."submission_status_history" ENABLE ROW LEVEL SECURITY;
