CREATE TABLE "setup_state" (
	"server_id" uuid PRIMARY KEY NOT NULL,
	"code_hash" text,
	"code_expires_at" timestamp with time zone,
	"failed_tries" integer DEFAULT 0 NOT NULL,
	"session_hash" text,
	"session_expires_at" timestamp with time zone,
	"pending_user" jsonb,
	"user_created_at" timestamp with time zone,
	"completed_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "setup_state" ADD CONSTRAINT "setup_state_server_id_servers_id_fk" FOREIGN KEY ("server_id") REFERENCES "public"."servers"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
INSERT INTO "setup_state" ("server_id", "completed_at") SELECT "id", now() FROM "servers" WHERE EXISTS (SELECT 1 FROM "users");
