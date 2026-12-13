CREATE TABLE "backup_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"server_id" uuid NOT NULL,
	"status" text NOT NULL,
	"size_bytes" bigint,
	"offsite" boolean DEFAULT false NOT NULL,
	"error_code" text,
	"error_message" text,
	"items" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"finished_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "restore_tests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"server_id" uuid NOT NULL,
	"at" timestamp with time zone NOT NULL,
	"backup_run_id" uuid,
	"status" text NOT NULL,
	"checks" jsonb DEFAULT '{}'::jsonb NOT NULL
);
--> statement-breakpoint
ALTER TABLE "backup_runs" ADD CONSTRAINT "backup_runs_server_id_servers_id_fk" FOREIGN KEY ("server_id") REFERENCES "public"."servers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "restore_tests" ADD CONSTRAINT "restore_tests_server_id_servers_id_fk" FOREIGN KEY ("server_id") REFERENCES "public"."servers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "restore_tests" ADD CONSTRAINT "restore_tests_backup_run_id_backup_runs_id_fk" FOREIGN KEY ("backup_run_id") REFERENCES "public"."backup_runs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "backup_runs_server_started_idx" ON "backup_runs" USING btree ("server_id","started_at" desc);--> statement-breakpoint
CREATE INDEX "restore_tests_server_at_idx" ON "restore_tests" USING btree ("server_id","at" desc);--> statement-breakpoint
DO $$ BEGIN
	IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'vigia_backup') THEN
		CREATE ROLE vigia_backup NOLOGIN;
	END IF;
END $$;--> statement-breakpoint
GRANT pg_read_all_data TO vigia_backup;--> statement-breakpoint
GRANT USAGE ON SCHEMA public TO vigia_backup;--> statement-breakpoint
GRANT INSERT, SELECT ON "backup_runs", "restore_tests" TO vigia_backup;
