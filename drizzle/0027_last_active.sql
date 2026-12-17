ALTER TABLE "users" ADD COLUMN "last_active_at" timestamp with time zone;--> statement-breakpoint
CREATE INDEX "users_last_active_at" ON "users" USING btree ("last_active_at");--> statement-breakpoint
-- until now only the Eastern day was kept, so start from the beginning of each person's last one
UPDATE "users" u SET "last_active_at" = (d."day"::timestamp AT TIME ZONE 'America/New_York')
FROM (SELECT "user_id", max("day") AS "day" FROM "user_days" GROUP BY "user_id") d
WHERE d."user_id" = u."id";--> statement-breakpoint
CREATE OR REPLACE VIEW "stats"."signups" AS
	SELECT "rsvp_at" AS "created_at", lower("rsvp_ref") AS "ref", "hour_of_ai_url" IS NOT NULL AS "has_project",
		("rsvp_at" AT TIME ZONE 'America/New_York')::date AS "day"
	FROM "public"."users"
	WHERE "rsvp_at" IS NOT NULL AND NOT "is_test";--> statement-breakpoint
CREATE OR REPLACE VIEW "stats"."people" AS
	SELECT least(u."rsvp_at", CASE WHEN u."welcomed_at" IS NOT NULL THEN coalesce(u."first_login_at", u."created_at") END) AS "created_at",
		"credited_ref"(u) AS "ref",
		lower(u."rsvp_ref") AS "rsvp_ref",
		lower(u."ref") AS "account_ref",
		u."welcomed_at" IS NOT NULL AS "has_account",
		u."hour_of_ai_url" IS NOT NULL OR EXISTS (
			SELECT 1 FROM "public"."project_authors" pa JOIN "public"."projects" p ON p."id" = pa."project_id"
			WHERE pa."user_id" = u."id" AND p."approved_at" IS NOT NULL AND p."example_by" IS NULL
		) AS "has_project",
		"source_group"("source_detail"(u)) AS "source_group",
		"source_detail"(u) AS "source_detail",
		"new_to_hack_club"(u) AS "new_to_hack_club",
		(least(u."rsvp_at", CASE WHEN u."welcomed_at" IS NOT NULL THEN coalesce(u."first_login_at", u."created_at") END)
			AT TIME ZONE 'America/New_York')::date AS "day"
	FROM "public"."users" u
	WHERE NOT u."is_test" AND (u."rsvp_at" IS NOT NULL OR u."welcomed_at" IS NOT NULL);
