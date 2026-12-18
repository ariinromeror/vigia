CREATE TABLE "panel_devices" (
	"server_id" uuid NOT NULL,
	"key_hash" text NOT NULL,
	"label" text NOT NULL,
	"first_seen_at" timestamp with time zone NOT NULL,
	"last_seen_at" timestamp with time zone NOT NULL,
	CONSTRAINT "panel_devices_server_id_key_hash_pk" PRIMARY KEY("server_id","key_hash")
);
--> statement-breakpoint
ALTER TABLE "panel_devices" ADD CONSTRAINT "panel_devices_server_id_servers_id_fk" FOREIGN KEY ("server_id") REFERENCES "public"."servers"("id") ON DELETE cascade ON UPDATE no action;