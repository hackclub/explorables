-- a ship is the submission, so the time a project went public is when one was approved
ALTER TABLE "projects" ADD COLUMN "approved_at" timestamp with time zone;--> statement-breakpoint
UPDATE "projects" SET "approved_at" = "shipped_at";--> statement-breakpoint
CREATE INDEX "projects_approved_at" ON "projects" USING btree ("approved_at");--> statement-breakpoint
CREATE OR REPLACE VIEW "stats"."people" AS
	SELECT least(u."rsvp_at", CASE WHEN u."welcomed_at" IS NOT NULL THEN coalesce(u."first_login_at", u."created_at") END) AS "created_at",
		"credited_ref"(u) AS "ref",
		lower(u."rsvp_ref") AS "rsvp_ref",
		lower(u."ref") AS "account_ref",
		u."welcomed_at" IS NOT NULL AS "has_account",
		u."hour_of_ai_url" IS NOT NULL OR EXISTS (
			SELECT 1 FROM "public"."project_authors" pa JOIN "public"."projects" p ON p."id" = pa."project_id"
			WHERE pa."user_id" = u."id" AND p."approved_at" IS NOT NULL
		) AS "has_project"
	FROM "public"."users" u
	WHERE NOT u."is_test" AND (u."rsvp_at" IS NOT NULL OR u."welcomed_at" IS NOT NULL);
-- the old server still reads and writes shipped_at during the rollout, so it's dropped in a later migration
