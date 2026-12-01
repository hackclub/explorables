ALTER TABLE "signups" ADD COLUMN "excluded_from_stats" boolean DEFAULT false NOT NULL;--> statement-breakpoint
CREATE SCHEMA "stats";--> statement-breakpoint
-- counted signups without personal details
CREATE VIEW "stats"."signups" AS
	SELECT "created_at", lower("ref") AS "ref", "project_url" <> '' AS "has_project"
	FROM "public"."signups"
	WHERE NOT "excluded_from_stats";
