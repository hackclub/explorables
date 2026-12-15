ALTER TABLE "users" ALTER COLUMN "hca_sub" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "email_verified_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "rsvp_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "first_login_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "is_test" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "hour_of_ai_url" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "hour_of_ai_lab" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "hour_of_ai_id" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "age_confirmed" boolean;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "rsvp_address_line1" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "rsvp_address_line2" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "rsvp_city" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "rsvp_state" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "rsvp_postal_code" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "rsvp_country" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "rsvp_ref" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "rsvp_utm_source" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "rsvp_utm_medium" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "rsvp_utm_campaign" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "rsvp_utm_term" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "rsvp_utm_content" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "ip" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "user_agent" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "ref_override" text;--> statement-breakpoint
-- every row so far came from a Hack Club Auth login, whose email is verified
UPDATE "users" SET "first_login_at" = "created_at", "email_verified_at" = "created_at";--> statement-breakpoint
CREATE TEMP TABLE "rsvp_merge" ON COMMIT DROP AS
	SELECT DISTINCT ON (u."id") u."id" AS "user_id", s."id" AS "signup_id"
	FROM "signups" s
	JOIN "users" u ON u."hca_sub" = s."hca_sub" OR (s."hca_sub" IS NULL AND lower(u."email") = lower(s."email"))
	ORDER BY u."id", (u."hca_sub" = s."hca_sub") DESC;--> statement-breakpoint
-- RSVPs from people who also logged in join their row
UPDATE "users" u SET
	"rsvp_at" = s."created_at",
	"created_at" = least(u."created_at", s."created_at"),
	"email" = coalesce(u."email", s."email"),
	"first_name" = coalesce(u."first_name", nullif(s."first_name", '')),
	"email_verified_at" = coalesce(u."email_verified_at", s."email_verified_at"),
	"is_test" = u."is_test" OR s."excluded_from_stats",
	"hour_of_ai_url" = nullif(s."project_url", ''),
	"hour_of_ai_lab" = nullif(s."project_lab", ''),
	"hour_of_ai_id" = nullif(s."project_id", ''),
	"age_confirmed" = s."age_confirmed",
	"rsvp_address_line1" = s."address_line1",
	"rsvp_address_line2" = s."address_line2",
	"rsvp_city" = s."city",
	"rsvp_state" = s."state",
	"rsvp_postal_code" = s."postal_code",
	"rsvp_country" = s."country",
	"rsvp_ref" = s."ref",
	"rsvp_utm_source" = s."utm_source",
	"rsvp_utm_medium" = s."utm_medium",
	"rsvp_utm_campaign" = s."utm_campaign",
	"rsvp_utm_term" = s."utm_term",
	"rsvp_utm_content" = s."utm_content",
	"ip" = s."ip",
	"user_agent" = s."user_agent"
FROM "rsvp_merge" m JOIN "signups" s ON s."id" = m."signup_id"
WHERE u."id" = m."user_id";--> statement-breakpoint
-- the rest become people who haven't logged in (or whose login we no longer have)
INSERT INTO "users" (
	"hca_sub", "email", "first_name", "email_verified_at", "first_login_at", "rsvp_at", "is_test",
	"hour_of_ai_url", "hour_of_ai_lab", "hour_of_ai_id", "age_confirmed",
	"rsvp_address_line1", "rsvp_address_line2", "rsvp_city", "rsvp_state", "rsvp_postal_code", "rsvp_country",
	"rsvp_ref", "rsvp_utm_source", "rsvp_utm_medium", "rsvp_utm_campaign", "rsvp_utm_term", "rsvp_utm_content",
	"ip", "user_agent", "created_at", "updated_at"
)
SELECT
	s."hca_sub", s."email", nullif(s."first_name", ''), s."email_verified_at",
	CASE WHEN s."hca_sub" IS NOT NULL THEN s."email_verified_at" END, s."created_at", s."excluded_from_stats",
	nullif(s."project_url", ''), nullif(s."project_lab", ''), nullif(s."project_id", ''), s."age_confirmed",
	s."address_line1", s."address_line2", s."city", s."state", s."postal_code", s."country",
	s."ref", s."utm_source", s."utm_medium", s."utm_campaign", s."utm_term", s."utm_content",
	s."ip", s."user_agent", s."created_at", s."updated_at"
FROM "signups" s
WHERE NOT EXISTS (SELECT 1 FROM "rsvp_merge" m WHERE m."signup_id" = s."id");--> statement-breakpoint
CREATE UNIQUE INDEX "users_unclaimed_email" ON "users" USING btree (lower("email")) WHERE "users"."hca_sub" is null;--> statement-breakpoint
CREATE INDEX "users_lower_email" ON "users" USING btree (lower("email"));--> statement-breakpoint
-- the ref a person is credited to: an admin's override, else whichever of their RSVP and first login came first
CREATE FUNCTION "credited_ref"(u "users") RETURNS text LANGUAGE sql STABLE AS $$
	SELECT CASE
		WHEN u."ref_override" IS NOT NULL THEN nullif(lower(u."ref_override"), '')
		WHEN u."rsvp_at" IS NOT NULL AND (u."first_login_at" IS NULL OR u."rsvp_at" <= u."first_login_at") THEN lower(u."rsvp_ref")
		ELSE lower(u."ref")
	END
$$;--> statement-breakpoint
CREATE OR REPLACE VIEW "stats"."signups" AS
	SELECT "rsvp_at" AS "created_at", lower("rsvp_ref") AS "ref", "hour_of_ai_url" IS NOT NULL AS "has_project"
	FROM "public"."users"
	WHERE "rsvp_at" IS NOT NULL AND NOT "is_test";--> statement-breakpoint
-- counts RSVPs and finished accounts, so a login alone changes no one's numbers
CREATE OR REPLACE VIEW "stats"."people" AS
	SELECT least(u."rsvp_at", CASE WHEN u."welcomed_at" IS NOT NULL THEN coalesce(u."first_login_at", u."created_at") END) AS "created_at",
		"credited_ref"(u) AS "ref",
		lower(u."rsvp_ref") AS "rsvp_ref",
		lower(u."ref") AS "account_ref",
		u."welcomed_at" IS NOT NULL AS "has_account",
		u."hour_of_ai_url" IS NOT NULL OR EXISTS (
			SELECT 1 FROM "public"."project_authors" pa JOIN "public"."projects" p ON p."id" = pa."project_id"
			WHERE pa."user_id" = u."id" AND p."shipped_at" IS NOT NULL
		) AS "has_project"
	FROM "public"."users" u
	WHERE NOT u."is_test" AND (u."rsvp_at" IS NOT NULL OR u."welcomed_at" IS NOT NULL);
-- signups stays one more deploy, for RSVPs the old server takes during the rollout
