-- Field checks (safety net under the API validation): name, email, company and message
-- lengths, phone digits (6-14) and the demo form's country code. Same limits as the API.
-- Undo: drizzle/down/0003_field_checks.down.sql
ALTER TABLE "website"."contact_enquiries" ADD CONSTRAINT "contact_enquiries_full_name_length_check" CHECK (char_length("full_name") between 2 and 100);--> statement-breakpoint
ALTER TABLE "website"."contact_enquiries" ADD CONSTRAINT "contact_enquiries_email_length_check" CHECK (char_length("email") <= 254);--> statement-breakpoint
ALTER TABLE "website"."contact_enquiries" ADD CONSTRAINT "contact_enquiries_phone_number_digits_check" CHECK ("phone_number" ~ '^[0-9]{6,14}$');--> statement-breakpoint
ALTER TABLE "website"."contact_enquiries" ADD CONSTRAINT "contact_enquiries_company_name_length_check" CHECK (char_length("company_name") between 2 and 150);--> statement-breakpoint
ALTER TABLE "website"."contact_enquiries" ADD CONSTRAINT "contact_enquiries_message_length_check" CHECK (char_length("message") between 10 and 2000);--> statement-breakpoint
ALTER TABLE "website"."demo_requests" ADD CONSTRAINT "demo_requests_full_name_length_check" CHECK (char_length("full_name") between 2 and 100);--> statement-breakpoint
ALTER TABLE "website"."demo_requests" ADD CONSTRAINT "demo_requests_email_length_check" CHECK (char_length("work_email") <= 254);--> statement-breakpoint
ALTER TABLE "website"."demo_requests" ADD CONSTRAINT "demo_requests_phone_number_digits_check" CHECK ("phone_number" ~ '^[0-9]{6,14}$');--> statement-breakpoint
ALTER TABLE "website"."demo_requests" ADD CONSTRAINT "demo_requests_company_name_length_check" CHECK (char_length("company_name") between 2 and 150);--> statement-breakpoint
ALTER TABLE "website"."demo_requests" ADD CONSTRAINT "demo_requests_country_code_check" CHECK ("country_code" in ('+91', '+33', '+1', '+44', '+971', '+61', '+65', '+49'));--> statement-breakpoint
ALTER TABLE "website"."job_applications" ADD CONSTRAINT "job_applications_full_name_length_check" CHECK (char_length("full_name") between 2 and 100);--> statement-breakpoint
ALTER TABLE "website"."job_applications" ADD CONSTRAINT "job_applications_email_length_check" CHECK (char_length("email") <= 254);--> statement-breakpoint
ALTER TABLE "website"."job_applications" ADD CONSTRAINT "job_applications_phone_number_digits_check" CHECK ("phone_number" ~ '^[0-9]{6,14}$');