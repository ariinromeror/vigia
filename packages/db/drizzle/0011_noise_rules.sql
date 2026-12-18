CREATE TABLE "noise_rules" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"server_id" uuid NOT NULL,
	"source" text NOT NULL,
	"subject" text NOT NULL,
	"pattern" text NOT NULL,
	"reason" text NOT NULL,
	"status" text DEFAULT 'proposed' NOT NULL,
	"proposed_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"approved_at" timestamp with time zone,
	"removed_at" timestamp with time zone,
	"muted_count" integer DEFAULT 0 NOT NULL,
	"last_muted_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "noise_rules" ADD CONSTRAINT "noise_rules_server_id_servers_id_fk" FOREIGN KEY ("server_id") REFERENCES "public"."servers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "noise_rules_server_status_idx" ON "noise_rules" USING btree ("server_id","status");--> statement-breakpoint
ALTER TABLE "problems" ADD CONSTRAINT "problems_muted_by_noise_rules_id_fk" FOREIGN KEY ("muted_by") REFERENCES "public"."noise_rules"("id") ON DELETE set null ON UPDATE no action;