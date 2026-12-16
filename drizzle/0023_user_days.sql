CREATE TABLE "user_days" (
	"user_id" uuid NOT NULL,
	"day" date NOT NULL,
	CONSTRAINT "user_days_user_id_day_pk" PRIMARY KEY("user_id","day")
);
--> statement-breakpoint
ALTER TABLE "user_days" ADD CONSTRAINT "user_days_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "user_days_day" ON "user_days" USING btree ("day");--> statement-breakpoint
-- people active each Eastern day, for charting in Metabase
CREATE VIEW "stats"."daily_active" AS
	SELECT d."day", count(*)::int AS "active"
	FROM "user_days" d JOIN "users" u ON u."id" = d."user_id"
	WHERE NOT u."is_test"
	GROUP BY d."day";
