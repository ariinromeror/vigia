CREATE TABLE "app_cards" (
	"server_id" uuid NOT NULL,
	"app_name" text NOT NULL,
	"display_name" text,
	"about_es" text,
	"about_en" text,
	"kind" text DEFAULT 'real' NOT NULL,
	"group_name" text,
	"repo" text,
	"manageable" boolean DEFAULT false NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "app_cards_server_id_app_name_pk" PRIMARY KEY("server_id","app_name")
);
--> statement-breakpoint
ALTER TABLE "app_cards" ADD CONSTRAINT "app_cards_server_id_servers_id_fk" FOREIGN KEY ("server_id") REFERENCES "public"."servers"("id") ON DELETE cascade ON UPDATE no action;