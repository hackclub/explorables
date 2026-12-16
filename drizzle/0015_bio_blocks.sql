ALTER TABLE "users" ADD COLUMN "bio_blocks" jsonb;--> statement-breakpoint
-- approvals the server before 0014 made during that rollout
UPDATE "projects" SET "approved_at" = "shipped_at" WHERE "approved_at" IS NULL AND "shipped_at" IS NOT NULL;--> statement-breakpoint
DROP INDEX IF EXISTS "projects_shipped_at";--> statement-breakpoint
ALTER TABLE "projects" DROP COLUMN IF EXISTS "shipped_at";
