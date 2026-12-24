ALTER TABLE "ships" ADD COLUMN "hours" real;--> statement-breakpoint
ALTER TABLE "ships" ADD COLUMN "technical_features" text;--> statement-breakpoint
ALTER TABLE "ships" ADD COLUMN "justification" text;--> statement-breakpoint
ALTER TABLE "ships" ADD COLUMN "deflation" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "hackatime_id" integer;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "hca_shipping" jsonb;--> statement-breakpoint
UPDATE "users" u SET "hca_shipping" = s.shipping FROM (SELECT DISTINCT ON (hca_sub) hca_sub, shipping FROM "sessions" WHERE jsonb_typeof(shipping) = 'object' ORDER BY hca_sub, created_at DESC) s WHERE s.hca_sub = u.hca_sub;
