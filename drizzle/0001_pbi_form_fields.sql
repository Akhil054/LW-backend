-- Hand-written: aligns both forms with the final PBI (§4.9 Request a Demo, §4.10 Contact Us).
-- Existing rows are converted, not dropped.

-- Request a Demo: Contact Number becomes optional (country code and number are given together or not at all)
ALTER TABLE "website"."demo_requests" ALTER COLUMN "country_code" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "website"."demo_requests" ALTER COLUMN "phone_number" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "website"."demo_requests" ADD CONSTRAINT "demo_requests_phone_pair_check" CHECK (("country_code" is null) = ("phone_number" is null));--> statement-breakpoint

-- Request a Demo: the free-text message becomes Business Requirements (same 2000 limit),
-- Additional Comments is new, and Job Title is no longer collected.
ALTER TABLE "website"."demo_requests" RENAME COLUMN "message" TO "business_requirements";--> statement-breakpoint
ALTER TABLE "website"."demo_requests" ADD COLUMN "additional_comments" text;--> statement-breakpoint
ALTER TABLE "website"."demo_requests" DROP COLUMN "job_title";--> statement-breakpoint
ALTER TABLE "website"."demo_requests" ADD CONSTRAINT "demo_requests_business_requirements_length_check" CHECK (char_length("business_requirements") <= 2000);--> statement-breakpoint
ALTER TABLE "website"."demo_requests" ADD CONSTRAINT "demo_requests_additional_comments_length_check" CHECK (char_length("additional_comments") <= 1000);--> statement-breakpoint

-- Request a Demo: duplicate check (same email + product/service inside the duplicate window)
CREATE INDEX "demo_requests_duplicate_idx" ON "website"."demo_requests" USING btree (lower("work_email"),"product_slug","created_at" DESC NULLS LAST);--> statement-breakpoint

-- Contact Us: the PBI's 7 enquiry types (old values mapped to the closest new type)
UPDATE "website"."contact_enquiries" SET "enquiry_type" = CASE "enquiry_type"
  WHEN 'SALES' THEN 'PRODUCT_ENQUIRY'
  WHEN 'SERVICES' THEN 'TECHNOLOGY_SERVICES'
  WHEN 'PARTNERSHIP' THEN 'BUSINESS_COLLABORATION'
  WHEN 'SUPPORT' THEN 'TECHNICAL_SUPPORT'
  WHEN 'CAREERS' THEN 'CAREER_OPPORTUNITIES'
  ELSE 'OTHER' END
WHERE "enquiry_type" NOT IN ('PRODUCT_ENQUIRY', 'CUSTOM_PRODUCT_DEVELOPMENT', 'TECHNOLOGY_SERVICES', 'BUSINESS_COLLABORATION', 'TECHNICAL_SUPPORT', 'CAREER_OPPORTUNITIES', 'OTHER');--> statement-breakpoint
ALTER TABLE "website"."contact_enquiries" ADD CONSTRAINT "contact_enquiries_enquiry_type_check" CHECK ("enquiry_type" in ('PRODUCT_ENQUIRY', 'CUSTOM_PRODUCT_DEVELOPMENT', 'TECHNOLOGY_SERVICES', 'BUSINESS_COLLABORATION', 'TECHNICAL_SUPPORT', 'CAREER_OPPORTUNITIES', 'OTHER'));--> statement-breakpoint

-- Contact Us: required Subject (existing rows get a neutral subject)
ALTER TABLE "website"."contact_enquiries" ADD COLUMN "subject" text;--> statement-breakpoint
UPDATE "website"."contact_enquiries" SET "subject" = 'Website enquiry' WHERE "subject" IS NULL;--> statement-breakpoint
ALTER TABLE "website"."contact_enquiries" ALTER COLUMN "subject" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "website"."contact_enquiries" ADD CONSTRAINT "contact_enquiries_subject_length_check" CHECK (char_length("subject") between 3 and 150);
