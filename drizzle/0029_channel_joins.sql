CREATE TABLE "channel_joins" (
	"channel" text NOT NULL,
	"slack_id" text NOT NULL,
	"joined_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "channel_joins_channel_slack_id_pk" PRIMARY KEY("channel","slack_id")
);
