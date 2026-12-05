CREATE SCHEMA "website";
--> statement-breakpoint
-- Hand-written: default access is revoked; only the owning role (the backend) uses this schema.
REVOKE ALL ON SCHEMA "website" FROM PUBLIC;
--> statement-breakpoint
-- Hand-written: formats public reference numbers, zero-padded to at least 4 digits, never truncated.
CREATE FUNCTION "website"."format_reference"(prefix text, n bigint) RETURNS text
  LANGUAGE sql IMMUTABLE STRICT
  AS $$ SELECT prefix || lpad(n::text, greatest(4, length(n::text)), '0') $$;
--> statement-breakpoint
CREATE SEQUENCE "website"."contact_enquiry_ref_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1;--> statement-breakpoint
CREATE SEQUENCE "website"."demo_request_ref_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1;--> statement-breakpoint
CREATE TABLE "website"."contact_enquiries" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "website"."contact_enquiries_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"reference_no" text DEFAULT website.format_reference('LW-CE-', nextval('website.contact_enquiry_ref_seq')) NOT NULL,
	"full_name" text NOT NULL,
	"email" text NOT NULL,
	"country_code" text NOT NULL,
	"phone_number" text NOT NULL,
	"company_name" text,
	"enquiry_type" text NOT NULL,
	"message" text NOT NULL,
	"consent_at" timestamp with time zone NOT NULL,
	"source_page" text NOT NULL,
	"status" text DEFAULT 'new' NOT NULL,
	"ip_hash" text,
	"user_agent" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "contact_enquiries_reference_no_unique" UNIQUE("reference_no"),
	CONSTRAINT "contact_enquiries_status_check" CHECK ("status" in ('new', 'contacted', 'closed'))
);
--> statement-breakpoint
CREATE TABLE "website"."demo_requests" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "website"."demo_requests_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"reference_no" text DEFAULT website.format_reference('LW-DR-', nextval('website.demo_request_ref_seq')) NOT NULL,
	"full_name" text NOT NULL,
	"work_email" text NOT NULL,
	"country_code" text NOT NULL,
	"phone_number" text NOT NULL,
	"company_name" text NOT NULL,
	"job_title" text,
	"product_slug" text NOT NULL,
	"preferred_date" date,
	"message" text,
	"consent_at" timestamp with time zone NOT NULL,
	"source_page" text NOT NULL,
	"status" text DEFAULT 'new' NOT NULL,
	"ip_hash" text,
	"user_agent" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "demo_requests_reference_no_unique" UNIQUE("reference_no"),
	CONSTRAINT "demo_requests_status_check" CHECK ("status" in ('new', 'contacted', 'closed'))
);
--> statement-breakpoint
CREATE INDEX "contact_enquiries_created_at_idx" ON "website"."contact_enquiries" USING btree ("created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "contact_enquiries_status_idx" ON "website"."contact_enquiries" USING btree ("status");--> statement-breakpoint
CREATE INDEX "demo_requests_created_at_idx" ON "website"."demo_requests" USING btree ("created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "demo_requests_status_idx" ON "website"."demo_requests" USING btree ("status");--> statement-breakpoint
-- Hand-written: row-level security with no policies. The table owner (the backend's role)
-- bypasses RLS; any other role, such as Supabase's anon/authenticated, gets no rows.
ALTER TABLE "website"."demo_requests" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "website"."contact_enquiries" ENABLE ROW LEVEL SECURITY;
