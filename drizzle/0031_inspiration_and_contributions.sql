ALTER TABLE "project_authors" ADD COLUMN "contribution" text;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "inspiration" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "inspiration_added_at" timestamp with time zone;