CREATE TABLE "classification_cache" (
	"id" text PRIMARY KEY NOT NULL,
	"namespace" text NOT NULL,
	"verdict" text NOT NULL,
	"stored_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "classification_candidates" (
	"id" text PRIMARY KEY NOT NULL,
	"dedupe_key" text NOT NULL,
	"release_name" text NOT NULL,
	"game_title" text,
	"platform" text,
	"size_bytes" bigint,
	"reasons" text NOT NULL,
	"signals" text NOT NULL,
	"priority" integer DEFAULT 0 NOT NULL,
	"seen_count" integer DEFAULT 1 NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"human_label" text,
	"notes" text,
	"reviewed_at" bigint,
	"suggested_label" text,
	"suggested_confidence" double precision,
	"suggested_model" text,
	"suggested_at" bigint,
	"created_at" bigint DEFAULT (EXTRACT(EPOCH FROM now()) * 1000)::bigint
);
--> statement-breakpoint
CREATE TABLE "collection_games" (
	"id" text PRIMARY KEY NOT NULL,
	"collection_id" text NOT NULL,
	"game_id" text NOT NULL,
	"added_at" bigint DEFAULT (EXTRACT(EPOCH FROM now()) * 1000)::bigint
);
--> statement-breakpoint
CREATE TABLE "collections" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"type" text DEFAULT 'manual' NOT NULL,
	"rules" jsonb,
	"created_at" bigint DEFAULT (EXTRACT(EPOCH FROM now()) * 1000)::bigint
);
--> statement-breakpoint
CREATE TABLE "custom_formats" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	"specs" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"score" integer DEFAULT 0 NOT NULL,
	"hard_reject" boolean DEFAULT false NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" bigint DEFAULT (EXTRACT(EPOCH FROM now()) * 1000)::bigint,
	"updated_at" bigint DEFAULT (EXTRACT(EPOCH FROM now()) * 1000)::bigint
);
--> statement-breakpoint
CREATE TABLE "ddl_hoster_usage" (
	"id" text PRIMARY KEY NOT NULL,
	"downloader_id" text NOT NULL,
	"hoster" text NOT NULL,
	"day" text NOT NULL,
	"bytes" bigint DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ddl_jobs" (
	"id" text PRIMARY KEY NOT NULL,
	"downloader_id" text NOT NULL,
	"game_id" text NOT NULL,
	"title" text NOT NULL,
	"links" jsonb NOT NULL,
	"password" text,
	"created_at" bigint DEFAULT (EXTRACT(EPOCH FROM now()) * 1000)::bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "download_events" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"game_id" text,
	"game_title" text NOT NULL,
	"event_type" text NOT NULL,
	"release_title" text NOT NULL,
	"downloader_name" text,
	"message" text,
	"created_at" bigint DEFAULT (EXTRACT(EPOCH FROM now()) * 1000)::bigint
);
--> statement-breakpoint
CREATE TABLE "game_achievement_progress" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"game_id" text NOT NULL,
	"provider" text NOT NULL,
	"unlocked" integer DEFAULT 0 NOT NULL,
	"total" integer DEFAULT 0 NOT NULL,
	"rarest_name" text,
	"rarest_percent" double precision,
	"last_unlocked_at" bigint,
	"synced_at" bigint DEFAULT (EXTRACT(EPOCH FROM now()) * 1000)::bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "game_play_sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"game_id" text NOT NULL,
	"user_id" text NOT NULL,
	"started_at" bigint NOT NULL,
	"ended_at" bigint,
	"source" text DEFAULT 'manual' NOT NULL,
	"created_at" bigint DEFAULT (EXTRACT(EPOCH FROM now()) * 1000)::bigint
);
--> statement-breakpoint
CREATE TABLE "game_status_events" (
	"id" text PRIMARY KEY NOT NULL,
	"game_id" text NOT NULL,
	"user_id" text NOT NULL,
	"status" text NOT NULL,
	"created_at" bigint DEFAULT (EXTRACT(EPOCH FROM now()) * 1000)::bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "game_tags" (
	"id" text PRIMARY KEY NOT NULL,
	"game_id" text NOT NULL,
	"tag_id" text NOT NULL,
	"added_at" bigint DEFAULT (EXTRACT(EPOCH FROM now()) * 1000)::bigint
);
--> statement-breakpoint
CREATE TABLE "library_scan_ignored" (
	"id" text PRIMARY KEY NOT NULL,
	"root_folder_id" text NOT NULL,
	"folder_name" text NOT NULL,
	"created_at" bigint DEFAULT (EXTRACT(EPOCH FROM now()) * 1000)::bigint
);
--> statement-breakpoint
CREATE TABLE "quests" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"period" text NOT NULL,
	"period_start" text NOT NULL,
	"kind" text NOT NULL,
	"game_id" text,
	"target" integer NOT NULL,
	"progress" integer DEFAULT 0 NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"completed_at" bigint,
	"created_at" bigint DEFAULT (EXTRACT(EPOCH FROM now()) * 1000)::bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "release_profiles" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"min_score" integer DEFAULT 0 NOT NULL,
	"protocol_preference" text DEFAULT 'either' NOT NULL,
	"required_terms" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"ignored_terms" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"min_seeders" integer DEFAULT 0 NOT NULL,
	"max_size_bytes" bigint,
	"built_in_overrides" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"format_scores" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" bigint DEFAULT (EXTRACT(EPOCH FROM now()) * 1000)::bigint,
	"updated_at" bigint DEFAULT (EXTRACT(EPOCH FROM now()) * 1000)::bigint,
	CONSTRAINT "release_profiles_user_id_unique" UNIQUE("user_id")
);
--> statement-breakpoint
CREATE TABLE "tags" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	"color" text,
	"created_at" bigint DEFAULT (EXTRACT(EPOCH FROM now()) * 1000)::bigint,
	"updated_at" bigint DEFAULT (EXTRACT(EPOCH FROM now()) * 1000)::bigint
);
--> statement-breakpoint
CREATE TABLE "webhook_deliveries" (
	"id" text PRIMARY KEY NOT NULL,
	"subscription_id" text NOT NULL,
	"event_id" text NOT NULL,
	"event_type" text NOT NULL,
	"attempt" integer DEFAULT 1 NOT NULL,
	"status_code" integer,
	"error" text,
	"duration_ms" integer,
	"created_at" bigint DEFAULT (EXTRACT(EPOCH FROM now()) * 1000)::bigint
);
--> statement-breakpoint
CREATE TABLE "webhook_subscriptions" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	"url" text NOT NULL,
	"secret" text NOT NULL,
	"events" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"created_at" bigint DEFAULT (EXTRACT(EPOCH FROM now()) * 1000)::bigint,
	"updated_at" bigint DEFAULT (EXTRACT(EPOCH FROM now()) * 1000)::bigint
);
--> statement-breakpoint
DROP INDEX "integration_requests_user_external_id_idx";--> statement-breakpoint
ALTER TABLE "user_settings" ALTER COLUMN "rename_pattern" SET DEFAULT '{Platform}/{Title} ({Region})';--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN "game_modes" jsonb;--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN "videos" jsonb;--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN "status_sync_source" text;--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN "installed_version_source" text;--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN "upgrade_policy" text;--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN "finish_by" text;--> statement-breakpoint
ALTER TABLE "indexers" ADD COLUMN "timeout_seconds" integer;--> statement-breakpoint
ALTER TABLE "integration_requests" ADD COLUMN "provider" text DEFAULT 'seerrng' NOT NULL;--> statement-breakpoint
ALTER TABLE "rss_feed_items" ADD COLUMN "links" jsonb;--> statement-breakpoint
ALTER TABLE "rss_feed_items" ADD COLUMN "magnet_link" text;--> statement-breakpoint
ALTER TABLE "rss_feeds" ADD COLUMN "extract_links" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "upgrade_policy" text DEFAULT 'notify' NOT NULL;--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "upgrade_replace_mode" text DEFAULT 'off' NOT NULL;--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "folder_for_single_files" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "addon_subfolders" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "quests_enabled" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "collection_games" ADD CONSTRAINT "collection_games_collection_id_collections_id_fk" FOREIGN KEY ("collection_id") REFERENCES "public"."collections"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "collection_games" ADD CONSTRAINT "collection_games_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "collections" ADD CONSTRAINT "collections_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "custom_formats" ADD CONSTRAINT "custom_formats_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ddl_hoster_usage" ADD CONSTRAINT "ddl_hoster_usage_downloader_id_downloaders_id_fk" FOREIGN KEY ("downloader_id") REFERENCES "public"."downloaders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ddl_jobs" ADD CONSTRAINT "ddl_jobs_downloader_id_downloaders_id_fk" FOREIGN KEY ("downloader_id") REFERENCES "public"."downloaders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ddl_jobs" ADD CONSTRAINT "ddl_jobs_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "download_events" ADD CONSTRAINT "download_events_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "download_events" ADD CONSTRAINT "download_events_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "game_achievement_progress" ADD CONSTRAINT "game_achievement_progress_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "game_achievement_progress" ADD CONSTRAINT "game_achievement_progress_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "game_play_sessions" ADD CONSTRAINT "game_play_sessions_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "game_play_sessions" ADD CONSTRAINT "game_play_sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "game_status_events" ADD CONSTRAINT "game_status_events_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "game_status_events" ADD CONSTRAINT "game_status_events_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "game_tags" ADD CONSTRAINT "game_tags_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "game_tags" ADD CONSTRAINT "game_tags_tag_id_tags_id_fk" FOREIGN KEY ("tag_id") REFERENCES "public"."tags"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_scan_ignored" ADD CONSTRAINT "library_scan_ignored_root_folder_id_root_folders_id_fk" FOREIGN KEY ("root_folder_id") REFERENCES "public"."root_folders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quests" ADD CONSTRAINT "quests_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quests" ADD CONSTRAINT "quests_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "release_profiles" ADD CONSTRAINT "release_profiles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tags" ADD CONSTRAINT "tags_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "webhook_deliveries" ADD CONSTRAINT "webhook_deliveries_subscription_id_webhook_subscriptions_id_fk" FOREIGN KEY ("subscription_id") REFERENCES "public"."webhook_subscriptions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "webhook_subscriptions" ADD CONSTRAINT "webhook_subscriptions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "classification_cache_stored_at_idx" ON "classification_cache" USING btree ("stored_at");--> statement-breakpoint
CREATE UNIQUE INDEX "classification_candidates_dedupe_idx" ON "classification_candidates" USING btree ("dedupe_key");--> statement-breakpoint
CREATE UNIQUE INDEX "collection_games_collection_game_idx" ON "collection_games" USING btree ("collection_id","game_id");--> statement-breakpoint
CREATE INDEX "collections_user_idx" ON "collections" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "custom_formats_user_idx" ON "custom_formats" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "ddl_hoster_usage_downloader_idx" ON "ddl_hoster_usage" USING btree ("downloader_id");--> statement-breakpoint
CREATE INDEX "ddl_jobs_downloader_idx" ON "ddl_jobs" USING btree ("downloader_id");--> statement-breakpoint
CREATE INDEX "download_events_user_created_idx" ON "download_events" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "game_achievement_progress_unique_idx" ON "game_achievement_progress" USING btree ("game_id","user_id","provider");--> statement-breakpoint
CREATE INDEX "game_achievement_progress_user_idx" ON "game_achievement_progress" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "game_play_sessions_game_user_idx" ON "game_play_sessions" USING btree ("game_id","user_id");--> statement-breakpoint
CREATE INDEX "game_play_sessions_user_started_idx" ON "game_play_sessions" USING btree ("user_id","started_at");--> statement-breakpoint
CREATE UNIQUE INDEX "game_play_sessions_one_running_idx" ON "game_play_sessions" USING btree ("user_id") WHERE "game_play_sessions"."ended_at" is null;--> statement-breakpoint
CREATE INDEX "game_status_events_game_idx" ON "game_status_events" USING btree ("game_id");--> statement-breakpoint
CREATE INDEX "game_status_events_user_created_idx" ON "game_status_events" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "game_tags_game_tag_idx" ON "game_tags" USING btree ("game_id","tag_id");--> statement-breakpoint
CREATE UNIQUE INDEX "library_scan_ignored_root_name_idx" ON "library_scan_ignored" USING btree ("root_folder_id","folder_name");--> statement-breakpoint
CREATE UNIQUE INDEX "quests_user_period_kind_idx" ON "quests" USING btree ("user_id","period","period_start","kind");--> statement-breakpoint
CREATE INDEX "quests_user_start_idx" ON "quests" USING btree ("user_id","period_start");--> statement-breakpoint
CREATE INDEX "tags_user_idx" ON "tags" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "webhook_deliveries_sub_created_idx" ON "webhook_deliveries" USING btree ("subscription_id","created_at");--> statement-breakpoint
CREATE INDEX "webhook_subscriptions_user_id_idx" ON "webhook_subscriptions" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "integration_requests_user_provider_external_idx" ON "integration_requests" USING btree ("user_id","provider","external_request_id");--> statement-breakpoint
WITH ranked_live_requests AS (
	SELECT "id", ROW_NUMBER() OVER (
		PARTITION BY "user_id", "provider", "game_id"
		ORDER BY "created_at" ASC, "id" ASC
	) AS "position"
	FROM "integration_requests"
	WHERE "game_id" IS NOT NULL AND "status" <> 'cancelled'
)
UPDATE "integration_requests"
SET "game_id" = NULL,
	"status" = 'failed',
	"error_message" = 'Superseded by an older live request'
WHERE "id" IN (SELECT "id" FROM ranked_live_requests WHERE "position" > 1);--> statement-breakpoint
CREATE UNIQUE INDEX "integration_requests_live_game_idx" ON "integration_requests" USING btree ("user_id","provider","game_id") WHERE "integration_requests"."game_id" is not null and "integration_requests"."status" <> 'cancelled';
--> statement-breakpoint
UPDATE "games" SET "installed_version_source" = 'manual'
WHERE "installed_version" IS NOT NULL AND "installed_version" <> '';
--> statement-breakpoint
INSERT INTO "game_status_events" ("id", "game_id", "user_id", "status", "created_at")
SELECT "id" || '-added', "id", "user_id",
  CASE WHEN "status" IN ('owned', 'completed') THEN 'owned' ELSE "status" END,
  COALESCE("added_at", (EXTRACT(EPOCH FROM now()) * 1000)::bigint)
FROM "games" WHERE "user_id" IS NOT NULL;
--> statement-breakpoint
INSERT INTO "game_status_events" ("id", "game_id", "user_id", "status", "created_at")
SELECT "id" || '-completed', "id", "user_id", 'completed',
  GREATEST(COALESCE("completed_at", 0), COALESCE("added_at", 0), 1)
FROM "games" WHERE "user_id" IS NOT NULL AND "status" = 'completed';
--> statement-breakpoint
UPDATE "user_settings" SET "rename_pattern" = CASE
  WHEN btrim("rename_pattern") = '' THEN '{Platform}/{Title} ({Region})'
  ELSE "rename_pattern"
END
WHERE btrim("rename_pattern") = '';
