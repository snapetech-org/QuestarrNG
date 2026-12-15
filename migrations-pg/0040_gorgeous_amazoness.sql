CREATE TABLE "game_list_items" (
	"id" text PRIMARY KEY NOT NULL,
	"list_id" text NOT NULL,
	"game_id" text NOT NULL,
	"added_at" bigint DEFAULT (EXTRACT(EPOCH FROM now()) * 1000)::bigint
);
--> statement-breakpoint
CREATE TABLE "game_lists" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	"created_at" bigint DEFAULT (EXTRACT(EPOCH FROM now()) * 1000)::bigint,
	"updated_at" bigint DEFAULT (EXTRACT(EPOCH FROM now()) * 1000)::bigint
);
--> statement-breakpoint
ALTER TABLE "api_keys" ALTER COLUMN "scope" SET DEFAULT 'integration:all';--> statement-breakpoint
ALTER TABLE "game_downloads" ADD COLUMN "owner_user_id" text;--> statement-breakpoint
ALTER TABLE "game_downloads" ADD COLUMN "error_message_i18n" text;--> statement-breakpoint
ALTER TABLE "game_downloads" ADD COLUMN "seerr_external_request_id" text;--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN "rawg_id" integer;--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN "rawg_slug" text;--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN "target_operating_system" text;--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN "target_architecture" text;--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN "seerr_external_request_id" text;--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN "seerr_variant" jsonb;--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN "seerr_cancelled" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN "seerr_dispatching" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN "seerr_recovery_required" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN "proton_tier" text;--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN "deck_status" text;--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN "linux_compat_checked_at" bigint;--> statement-breakpoint
ALTER TABLE "import_task_items" ADD COLUMN "error_message_i18n" text;--> statement-breakpoint
ALTER TABLE "import_tasks" ADD COLUMN "error_message_i18n" text;--> statement-breakpoint
ALTER TABLE "integration_requests" ADD COLUMN "download_id" text;--> statement-breakpoint
ALTER TABLE "integration_requests" ADD COLUMN "attempted_at" bigint DEFAULT (EXTRACT(EPOCH FROM now()) * 1000)::bigint;--> statement-breakpoint
ALTER TABLE "notifications" ADD COLUMN "message_i18n" text;--> statement-breakpoint
ALTER TABLE "platform_mappings" ADD COLUMN "romm_platform_slug" text;--> statement-breakpoint
ALTER TABLE "rss_feeds" ADD COLUMN "error_message_i18n" text;--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "release_scoring_enabled" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "release_scoring_profile" text;--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "linux_auto_search_policy" text DEFAULT 'off' NOT NULL;--> statement-breakpoint
ALTER TABLE "game_list_items" ADD CONSTRAINT "game_list_items_list_id_game_lists_id_fk" FOREIGN KEY ("list_id") REFERENCES "public"."game_lists"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "game_list_items" ADD CONSTRAINT "game_list_items_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "game_lists" ADD CONSTRAINT "game_lists_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "game_list_items_list_game_idx" ON "game_list_items" USING btree ("list_id","game_id");--> statement-breakpoint
CREATE INDEX "game_list_items_game_idx" ON "game_list_items" USING btree ("game_id");--> statement-breakpoint
CREATE UNIQUE INDEX "game_lists_user_name_idx" ON "game_lists" USING btree ("user_id","name");--> statement-breakpoint
ALTER TABLE "game_downloads" ADD CONSTRAINT "game_downloads_owner_user_id_users_id_fk" FOREIGN KEY ("owner_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "integration_requests" ADD CONSTRAINT "integration_requests_download_id_game_downloads_id_fk" FOREIGN KEY ("download_id") REFERENCES "public"."game_downloads"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "game_downloads_seerr_request_idx" ON "game_downloads" USING btree ("seerr_external_request_id");--> statement-breakpoint
CREATE INDEX "game_downloads_owner_status_idx" ON "game_downloads" USING btree ("owner_user_id","status");--> statement-breakpoint
ALTER TABLE "games" ADD CONSTRAINT "games_seerr_external_request_id_unique" UNIQUE("seerr_external_request_id");