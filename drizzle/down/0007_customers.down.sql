-- Undo for 0007_customers.sql. WARNING: deletes every customer and case study, including those
-- added in the admin panel and their logos. Nothing else references the table.
-- Run with: npm run db:rollback -- 0007_customers
DROP TABLE "website"."customers";
DROP TYPE "website"."customer_status";
-- 1796384407637 is this migration's "when" in drizzle/meta/_journal.json.
DELETE FROM "drizzle"."__drizzle_migrations" WHERE "created_at" = 1796384407637;
