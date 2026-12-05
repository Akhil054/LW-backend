-- Admin panel: when each admin last opened each list (sidebar "unread" counts).
-- Undo: drizzle/down/0005_admin_list_views.down.sql
CREATE TABLE "website"."admin_list_views" (
	"admin_id" bigint NOT NULL,
	"submission_type" "website"."submission_type" NOT NULL,
	"seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "admin_list_views_admin_id_submission_type_pk" PRIMARY KEY("admin_id","submission_type")
);
--> statement-breakpoint
ALTER TABLE "website"."admin_list_views" ADD CONSTRAINT "admin_list_views_admin_id_admin_users_id_fk" FOREIGN KEY ("admin_id") REFERENCES "website"."admin_users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
-- Hand-written: row-level security with no policies, like the other tables.
ALTER TABLE "website"."admin_list_views" ENABLE ROW LEVEL SECURITY;
