CREATE TABLE "problem_log_snapshots" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"server_id" uuid NOT NULL,
	"problem_id" uuid NOT NULL,
	"captured_at" timestamp with time zone DEFAULT now() NOT NULL,
	"app_name" text NOT NULL,
	"lines" jsonb NOT NULL,
	"truncated" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
ALTER TABLE "problem_log_snapshots" ADD CONSTRAINT "problem_log_snapshots_server_id_servers_id_fk" FOREIGN KEY ("server_id") REFERENCES "public"."servers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "problem_log_snapshots" ADD CONSTRAINT "problem_log_snapshots_problem_id_problems_id_fk" FOREIGN KEY ("problem_id") REFERENCES "public"."problems"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "problem_log_snapshots_problem_idx" ON "problem_log_snapshots" USING btree ("problem_id","captured_at" desc);