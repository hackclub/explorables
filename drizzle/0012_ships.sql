CREATE TABLE "ships" (
	"id" serial PRIMARY KEY NOT NULL,
	"project_id" integer NOT NULL,
	"shipped_by" uuid,
	"decision" text,
	"minutes" integer,
	"tokens" integer,
	"reason" text,
	"reviewed_by" uuid,
	"reviewed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ships" ADD CONSTRAINT "ships_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ships" ADD CONSTRAINT "ships_shipped_by_users_id_fk" FOREIGN KEY ("shipped_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ships" ADD CONSTRAINT "ships_reviewed_by_users_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ships_project" ON "ships" USING btree ("project_id","created_at");--> statement-breakpoint
-- projects shipped so far, with any review they had
INSERT INTO "ships" ("project_id", "shipped_by", "decision", "tokens", "reviewed_at", "created_at")
SELECT "id", "created_by", CASE WHEN "reviewed_at" IS NOT NULL THEN 'approved' END, "tokens", "reviewed_at", "shipped_at"
FROM "projects" WHERE "shipped_at" IS NOT NULL AND "example_by" IS NULL;--> statement-breakpoint
-- the old server still reads projects.reviewed_at and tokens during the rollout, so those are dropped in a later migration
DROP TABLE "signups";
