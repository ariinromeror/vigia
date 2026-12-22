CREATE TABLE "repair_proposals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"server_id" uuid NOT NULL,
	"repair_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"app" text,
	"reason" text NOT NULL,
	"app_state" text,
	"preview" jsonb,
	"status" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"decided_at" timestamp with time zone,
	"decided_by" text,
	"result_reason" text,
	CONSTRAINT "repair_proposals_kind_ck" CHECK ("repair_proposals"."kind" in ('restart', 'stop', 'start', 'backup', 'free-space')),
	CONSTRAINT "repair_proposals_status_ck" CHECK ("repair_proposals"."status" in ('waiting', 'running', 'done', 'failed', 'rejected', 'expired', 'stale')),
	CONSTRAINT "repair_proposals_reason_ck" CHECK (char_length("repair_proposals"."reason") <= 1000)
);
--> statement-breakpoint
ALTER TABLE "repair_proposals" ADD CONSTRAINT "repair_proposals_server_id_servers_id_fk" FOREIGN KEY ("server_id") REFERENCES "public"."servers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "repair_proposals" ADD CONSTRAINT "repair_proposals_repair_id_repairs_id_fk" FOREIGN KEY ("repair_id") REFERENCES "public"."repairs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "repair_proposals_one_waiting_uq" ON "repair_proposals" USING btree ("repair_id") WHERE "repair_proposals"."status" = 'waiting';--> statement-breakpoint
CREATE INDEX "repair_proposals_server_status_idx" ON "repair_proposals" USING btree ("server_id","status","created_at");