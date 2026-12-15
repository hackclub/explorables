ALTER TABLE "projects" ADD COLUMN "play_url_added_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "source_url_added_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "thumbnail_added_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "description_added_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "last_name" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "birthdate" date;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "verification_status" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "ysws_eligible" boolean;--> statement-breakpoint
-- when these were added was never kept, so the last edit is the closest we have
UPDATE "projects" SET
	"play_url_added_at" = CASE WHEN "play_url" <> '' THEN "updated_at" END,
	"source_url_added_at" = CASE WHEN "source_url" <> '' THEN "updated_at" END,
	"thumbnail_added_at" = CASE WHEN "thumbnail_key" IS NOT NULL THEN "updated_at" END,
	"description_added_at" = CASE WHEN "description" <> '' THEN "updated_at" END;
