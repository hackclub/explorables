-- reviews live on ships since 0012, which kept these for the server still running during that deploy
ALTER TABLE "projects" DROP COLUMN IF EXISTS "reviewed_at";--> statement-breakpoint
ALTER TABLE "projects" DROP COLUMN IF EXISTS "reviewed_by";--> statement-breakpoint
ALTER TABLE "projects" DROP COLUMN IF EXISTS "tokens";
