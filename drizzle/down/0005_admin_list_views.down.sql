-- Undo for 0005_admin_list_views.sql (only loses "last opened" times; unread counts restart).
-- Run with: npm run db:rollback -- 0005_admin_list_views
DROP TABLE "website"."admin_list_views";
-- 1796300760248 is this migration's "when" in drizzle/meta/_journal.json.
DELETE FROM "drizzle"."__drizzle_migrations" WHERE "created_at" = 1796300760248;
