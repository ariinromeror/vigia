CREATE TABLE "ai_connections" (
	"server_id" uuid NOT NULL,
	"provider" text NOT NULL,
	"key_cipher" text NOT NULL,
	"last4" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ai_connections_server_id_provider_pk" PRIMARY KEY("server_id","provider")
);
--> statement-breakpoint
CREATE TABLE "ai_usage" (
	"server_id" uuid NOT NULL,
	"day" date NOT NULL,
	"provider" text NOT NULL,
	"calls" integer DEFAULT 0 NOT NULL,
	"tokens_in" integer DEFAULT 0 NOT NULL,
	"tokens_out" integer DEFAULT 0 NOT NULL,
	"cost_cents" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "ai_usage_server_id_day_provider_pk" PRIMARY KEY("server_id","day","provider")
);
--> statement-breakpoint
CREATE TABLE "problem_explanations" (
	"server_id" uuid NOT NULL,
	"fingerprint" text NOT NULL,
	"lang" text NOT NULL,
	"simple" text NOT NULL,
	"technical" text NOT NULL,
	"confidence" text NOT NULL,
	"provider" text NOT NULL,
	"model" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "problem_explanations_server_id_fingerprint_lang_pk" PRIMARY KEY("server_id","fingerprint","lang")
);
--> statement-breakpoint
ALTER TABLE "ai_connections" ADD CONSTRAINT "ai_connections_server_id_servers_id_fk" FOREIGN KEY ("server_id") REFERENCES "public"."servers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ai_usage" ADD CONSTRAINT "ai_usage_server_id_servers_id_fk" FOREIGN KEY ("server_id") REFERENCES "public"."servers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "problem_explanations" ADD CONSTRAINT "problem_explanations_server_id_servers_id_fk" FOREIGN KEY ("server_id") REFERENCES "public"."servers"("id") ON DELETE cascade ON UPDATE no action;