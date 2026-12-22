CREATE TABLE "repair_notes" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"server_id" uuid NOT NULL,
	"repair_id" uuid NOT NULL,
	"at" timestamp with time zone NOT NULL,
	"author" text NOT NULL,
	"body" text NOT NULL,
	CONSTRAINT "repair_notes_body_ck" CHECK (char_length("repair_notes"."body") <= 4000)
);
--> statement-breakpoint
CREATE TABLE "repairs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"server_id" uuid NOT NULL,
	"problem_id" uuid NOT NULL,
	"state" text NOT NULL,
	"origin" text NOT NULL,
	"problem_opened_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"applied_at" timestamp with time zone,
	"closed_at" timestamp with time zone,
	"summary" text,
	"fail_reason" text,
	CONSTRAINT "repairs_state_ck" CHECK ("repairs"."state" in ('to-repair', 'in-progress', 'waiting', 'watching', 'repaired', 'failed')),
	CONSTRAINT "repairs_origin_ck" CHECK ("repairs"."origin" in ('panel', 'repairer')),
	CONSTRAINT "repairs_summary_ck" CHECK (char_length("repairs"."summary") <= 2000)
);
--> statement-breakpoint
ALTER TABLE "repair_notes" ADD CONSTRAINT "repair_notes_server_id_servers_id_fk" FOREIGN KEY ("server_id") REFERENCES "public"."servers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "repair_notes" ADD CONSTRAINT "repair_notes_repair_id_repairs_id_fk" FOREIGN KEY ("repair_id") REFERENCES "public"."repairs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "repairs" ADD CONSTRAINT "repairs_server_id_servers_id_fk" FOREIGN KEY ("server_id") REFERENCES "public"."servers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "repairs" ADD CONSTRAINT "repairs_problem_id_problems_id_fk" FOREIGN KEY ("problem_id") REFERENCES "public"."problems"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "repair_notes_repair_at_idx" ON "repair_notes" USING btree ("repair_id","at");--> statement-breakpoint
CREATE UNIQUE INDEX "repairs_one_active_uq" ON "repairs" USING btree ("problem_id") WHERE "repairs"."state" in ('to-repair', 'in-progress', 'waiting', 'watching');--> statement-breakpoint
CREATE INDEX "repairs_server_state_idx" ON "repairs" USING btree ("server_id","state","updated_at" desc);