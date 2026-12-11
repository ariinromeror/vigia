CREATE TABLE "app_metric_minutes" (
	"server_id" uuid NOT NULL,
	"app_name" text NOT NULL,
	"minute" timestamp with time zone NOT NULL,
	"cpu_avg" double precision NOT NULL,
	"mem_avg" double precision NOT NULL,
	CONSTRAINT "app_metric_minutes_server_id_app_name_minute_pk" PRIMARY KEY("server_id","app_name","minute")
);
--> statement-breakpoint
CREATE TABLE "host_metric_minutes" (
	"server_id" uuid NOT NULL,
	"minute" timestamp with time zone NOT NULL,
	"cpu_avg" double precision NOT NULL,
	"cpu_max" double precision NOT NULL,
	"mem_used_avg" double precision NOT NULL,
	"swap_used_avg" double precision NOT NULL,
	"disk_used" double precision NOT NULL,
	"temp_max" double precision,
	"load1_avg" double precision NOT NULL,
	"net_rx_bps_avg" double precision NOT NULL,
	"net_tx_bps_avg" double precision NOT NULL,
	"battery_level" double precision,
	CONSTRAINT "host_metric_minutes_server_id_minute_pk" PRIMARY KEY("server_id","minute")
);
--> statement-breakpoint
ALTER TABLE "app_metric_minutes" ADD CONSTRAINT "app_metric_minutes_server_id_servers_id_fk" FOREIGN KEY ("server_id") REFERENCES "public"."servers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "host_metric_minutes" ADD CONSTRAINT "host_metric_minutes_server_id_servers_id_fk" FOREIGN KEY ("server_id") REFERENCES "public"."servers"("id") ON DELETE cascade ON UPDATE no action;