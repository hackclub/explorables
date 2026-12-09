ALTER TABLE "users" ADD COLUMN "ref" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "utm_source" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "utm_medium" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "utm_campaign" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "utm_term" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "utm_content" text;--> statement-breakpoint
-- one row per person: an RSVP and the account it links to by hca_sub count once,
-- credited to the ref of whichever gave us their email first
CREATE VIEW "stats"."people" AS
	SELECT least(s."created_at", u."created_at") AS "created_at",
		CASE WHEN u."id" IS NULL OR s."created_at" <= u."created_at" THEN lower(s."ref") ELSE lower(u."ref") END AS "ref",
		lower(s."ref") AS "rsvp_ref",
		lower(u."ref") AS "account_ref",
		u."id" IS NOT NULL AS "has_account",
		coalesce(s."project_url" <> '', false) OR EXISTS (
			SELECT 1 FROM "public"."project_authors" pa JOIN "public"."projects" p ON p."id" = pa."project_id"
			WHERE pa."user_id" = u."id" AND p."shipped_at" IS NOT NULL
		) AS "has_project"
	FROM "public"."signups" s FULL JOIN "public"."users" u ON u."hca_sub" = s."hca_sub"
	WHERE NOT coalesce(s."excluded_from_stats", false);
