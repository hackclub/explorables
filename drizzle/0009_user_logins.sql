ALTER TABLE "users" ALTER COLUMN "username" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "email" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "first_name" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "welcomed_at" timestamp with time zone;--> statement-breakpoint
UPDATE "users" SET "welcomed_at" = "created_at";--> statement-breakpoint
UPDATE "users" u SET "email" = s."email", "first_name" = s."given_name"
FROM (
	SELECT DISTINCT ON ("hca_sub") "hca_sub", "email", "given_name" FROM "sessions" ORDER BY "hca_sub", "created_at" DESC
) s
WHERE s."hca_sub" = u."hca_sub";--> statement-breakpoint
-- logins that never finished /welcome, from the sessions they still have
INSERT INTO "users" ("hca_sub", "slack_id", "email", "first_name", "created_at", "updated_at")
SELECT DISTINCT ON ("hca_sub") "hca_sub", "slack_id", "email", "given_name",
	min("created_at") OVER (PARTITION BY "hca_sub"), now()
FROM "sessions" s
WHERE NOT EXISTS (SELECT 1 FROM "users" u WHERE u."hca_sub" = s."hca_sub")
ORDER BY "hca_sub", "created_at" DESC;--> statement-breakpoint
-- the counts stay accounts, so logins alone don't change anyone's numbers
CREATE OR REPLACE VIEW "stats"."people" AS
	SELECT least(s."created_at", u."created_at") AS "created_at",
		CASE WHEN u."id" IS NULL OR s."created_at" <= u."created_at" THEN lower(s."ref") ELSE lower(u."ref") END AS "ref",
		lower(s."ref") AS "rsvp_ref",
		lower(u."ref") AS "account_ref",
		u."id" IS NOT NULL AS "has_account",
		coalesce(s."project_url" <> '', false) OR EXISTS (
			SELECT 1 FROM "public"."project_authors" pa JOIN "public"."projects" p ON p."id" = pa."project_id"
			WHERE pa."user_id" = u."id" AND p."shipped_at" IS NOT NULL
		) AS "has_project"
	FROM "public"."signups" s
	FULL JOIN (SELECT * FROM "public"."users" WHERE "welcomed_at" IS NOT NULL) u ON u."hca_sub" = s."hca_sub"
	WHERE NOT coalesce(s."excluded_from_stats", false);
