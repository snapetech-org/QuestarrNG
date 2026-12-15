CREATE TABLE `classification_cache` (
	`id` text PRIMARY KEY NOT NULL,
	`namespace` text NOT NULL,
	`verdict` text NOT NULL,
	`stored_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `classification_cache_stored_at_idx` ON `classification_cache` (`stored_at`);--> statement-breakpoint
CREATE TABLE `classification_candidates` (
	`id` text PRIMARY KEY NOT NULL,
	`dedupe_key` text NOT NULL,
	`release_name` text NOT NULL,
	`game_title` text,
	`platform` text,
	`size_bytes` integer,
	`reasons` text NOT NULL,
	`signals` text NOT NULL,
	`priority` integer DEFAULT 0 NOT NULL,
	`seen_count` integer DEFAULT 1 NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`human_label` text,
	`notes` text,
	`reviewed_at` integer,
	`suggested_label` text,
	`suggested_confidence` real,
	`suggested_model` text,
	`suggested_at` integer,
	`created_at` integer DEFAULT (strftime('%s', 'now') * 1000)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `classification_candidates_dedupe_idx` ON `classification_candidates` (`dedupe_key`);--> statement-breakpoint
CREATE TABLE `collection_games` (
	`id` text PRIMARY KEY NOT NULL,
	`collection_id` text NOT NULL,
	`game_id` text NOT NULL,
	`added_at` integer DEFAULT (strftime('%s', 'now') * 1000),
	FOREIGN KEY (`collection_id`) REFERENCES `collections`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`game_id`) REFERENCES `games`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `collection_games_collection_game_idx` ON `collection_games` (`collection_id`,`game_id`);--> statement-breakpoint
CREATE TABLE `collections` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`type` text DEFAULT 'manual' NOT NULL,
	`rules` text,
	`created_at` integer DEFAULT (strftime('%s', 'now') * 1000),
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `collections_user_idx` ON `collections` (`user_id`);--> statement-breakpoint
CREATE TABLE `custom_formats` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`specs` text DEFAULT '[]' NOT NULL,
	`score` integer DEFAULT 0 NOT NULL,
	`hard_reject` integer DEFAULT false NOT NULL,
	`enabled` integer DEFAULT true NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (strftime('%s', 'now') * 1000),
	`updated_at` integer DEFAULT (strftime('%s', 'now') * 1000),
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `custom_formats_user_idx` ON `custom_formats` (`user_id`);--> statement-breakpoint
CREATE TABLE `ddl_hoster_usage` (
	`id` text PRIMARY KEY NOT NULL,
	`downloader_id` text NOT NULL,
	`hoster` text NOT NULL,
	`day` text NOT NULL,
	`bytes` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`downloader_id`) REFERENCES `downloaders`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `ddl_hoster_usage_downloader_idx` ON `ddl_hoster_usage` (`downloader_id`);--> statement-breakpoint
CREATE TABLE `ddl_jobs` (
	`id` text PRIMARY KEY NOT NULL,
	`downloader_id` text NOT NULL,
	`game_id` text NOT NULL,
	`title` text NOT NULL,
	`links` text NOT NULL,
	`password` text,
	`created_at` integer DEFAULT (strftime('%s', 'now') * 1000) NOT NULL,
	FOREIGN KEY (`downloader_id`) REFERENCES `downloaders`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`game_id`) REFERENCES `games`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `ddl_jobs_downloader_idx` ON `ddl_jobs` (`downloader_id`);--> statement-breakpoint
CREATE TABLE `download_events` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`game_id` text,
	`game_title` text NOT NULL,
	`event_type` text NOT NULL,
	`release_title` text NOT NULL,
	`downloader_name` text,
	`message` text,
	`created_at` integer DEFAULT (strftime('%s', 'now') * 1000),
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`game_id`) REFERENCES `games`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `download_events_user_created_idx` ON `download_events` (`user_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `game_achievement_progress` (
	`id` text PRIMARY KEY NOT NULL,
	`provider` text NOT NULL,
	`game_id` text NOT NULL,
	`user_id` text NOT NULL,
	`unlocked` integer DEFAULT 0 NOT NULL,
	`total` integer DEFAULT 0 NOT NULL,
	`rarest_name` text,
	`rarest_percent` real,
	`last_unlocked_at` integer,
	`synced_at` integer DEFAULT (strftime('%s', 'now') * 1000) NOT NULL,
	FOREIGN KEY (`game_id`) REFERENCES `games`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `game_achievement_progress_unique_idx` ON `game_achievement_progress` (`game_id`,`user_id`,`provider`);--> statement-breakpoint
CREATE INDEX `game_achievement_progress_user_idx` ON `game_achievement_progress` (`user_id`);--> statement-breakpoint
CREATE TABLE `game_play_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`game_id` text NOT NULL,
	`user_id` text NOT NULL,
	`started_at` integer NOT NULL,
	`ended_at` integer,
	`source` text DEFAULT 'manual' NOT NULL,
	`created_at` integer DEFAULT (strftime('%s', 'now') * 1000),
	FOREIGN KEY (`game_id`) REFERENCES `games`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `game_play_sessions_game_user_idx` ON `game_play_sessions` (`game_id`,`user_id`);--> statement-breakpoint
CREATE INDEX `game_play_sessions_user_started_idx` ON `game_play_sessions` (`user_id`,`started_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `game_play_sessions_one_running_idx` ON `game_play_sessions` (`user_id`) WHERE "game_play_sessions"."ended_at" is null;--> statement-breakpoint
CREATE TABLE `game_status_events` (
	`id` text PRIMARY KEY NOT NULL,
	`game_id` text NOT NULL,
	`user_id` text NOT NULL,
	`status` text NOT NULL,
	`created_at` integer DEFAULT (strftime('%s', 'now') * 1000) NOT NULL,
	FOREIGN KEY (`game_id`) REFERENCES `games`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `game_status_events_game_idx` ON `game_status_events` (`game_id`);--> statement-breakpoint
CREATE INDEX `game_status_events_user_created_idx` ON `game_status_events` (`user_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `game_tags` (
	`id` text PRIMARY KEY NOT NULL,
	`game_id` text NOT NULL,
	`tag_id` text NOT NULL,
	`added_at` integer DEFAULT (strftime('%s', 'now') * 1000),
	FOREIGN KEY (`game_id`) REFERENCES `games`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`tag_id`) REFERENCES `tags`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `game_tags_game_tag_idx` ON `game_tags` (`game_id`,`tag_id`);--> statement-breakpoint
CREATE TABLE `library_scan_ignored` (
	`id` text PRIMARY KEY NOT NULL,
	`root_folder_id` text NOT NULL,
	`folder_name` text NOT NULL,
	`created_at` integer DEFAULT (strftime('%s', 'now') * 1000),
	FOREIGN KEY (`root_folder_id`) REFERENCES `root_folders`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `library_scan_ignored_root_name_idx` ON `library_scan_ignored` (`root_folder_id`,`folder_name`);--> statement-breakpoint
CREATE TABLE `quests` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`period` text NOT NULL,
	`period_start` text NOT NULL,
	`kind` text NOT NULL,
	`game_id` text,
	`target` integer NOT NULL,
	`progress` integer DEFAULT 0 NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`completed_at` integer,
	`created_at` integer DEFAULT (strftime('%s', 'now') * 1000) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`game_id`) REFERENCES `games`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `quests_user_period_kind_idx` ON `quests` (`user_id`,`period`,`period_start`,`kind`);--> statement-breakpoint
CREATE INDEX `quests_user_start_idx` ON `quests` (`user_id`,`period_start`);--> statement-breakpoint
CREATE TABLE `release_profiles` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`min_score` integer DEFAULT 0 NOT NULL,
	`protocol_preference` text DEFAULT 'either' NOT NULL,
	`required_terms` text DEFAULT '[]' NOT NULL,
	`ignored_terms` text DEFAULT '[]' NOT NULL,
	`min_seeders` integer DEFAULT 0 NOT NULL,
	`max_size_bytes` integer,
	`built_in_overrides` text DEFAULT '{}' NOT NULL,
	`format_scores` text DEFAULT '{}' NOT NULL,
	`created_at` integer DEFAULT (strftime('%s', 'now') * 1000),
	`updated_at` integer DEFAULT (strftime('%s', 'now') * 1000),
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `release_profiles_user_id_unique` ON `release_profiles` (`user_id`);--> statement-breakpoint
CREATE TABLE `tags` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`color` text,
	`created_at` integer DEFAULT (strftime('%s', 'now') * 1000),
	`updated_at` integer DEFAULT (strftime('%s', 'now') * 1000),
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `tags_user_idx` ON `tags` (`user_id`);--> statement-breakpoint
CREATE TABLE `webhook_deliveries` (
	`id` text PRIMARY KEY NOT NULL,
	`subscription_id` text NOT NULL,
	`event_id` text NOT NULL,
	`event_type` text NOT NULL,
	`attempt` integer DEFAULT 1 NOT NULL,
	`status_code` integer,
	`error` text,
	`duration_ms` integer,
	`created_at` integer DEFAULT (strftime('%s', 'now') * 1000),
	FOREIGN KEY (`subscription_id`) REFERENCES `webhook_subscriptions`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `webhook_deliveries_sub_created_idx` ON `webhook_deliveries` (`subscription_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `webhook_subscriptions` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`url` text NOT NULL,
	`secret` text NOT NULL,
	`events` text DEFAULT '[]' NOT NULL,
	`enabled` integer DEFAULT true NOT NULL,
	`created_at` integer DEFAULT (strftime('%s', 'now') * 1000),
	`updated_at` integer DEFAULT (strftime('%s', 'now') * 1000),
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `webhook_subscriptions_user_id_idx` ON `webhook_subscriptions` (`user_id`);--> statement-breakpoint
DROP INDEX `integration_requests_user_external_id_idx`;--> statement-breakpoint
ALTER TABLE `integration_requests` ADD `provider` text DEFAULT 'seerrng' NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `integration_requests_user_provider_external_idx` ON `integration_requests` (`user_id`,`provider`,`external_request_id`);--> statement-breakpoint
WITH ranked_live_requests AS (
	SELECT `id`, ROW_NUMBER() OVER (
		PARTITION BY `user_id`, `provider`, `game_id`
		ORDER BY `created_at` ASC, `id` ASC
	) AS `position`
	FROM `integration_requests`
	WHERE `game_id` IS NOT NULL AND `status` <> 'cancelled'
)
UPDATE `integration_requests`
SET `game_id` = NULL,
	`status` = 'failed',
	`error_message` = 'Superseded by an older live request'
WHERE `id` IN (SELECT `id` FROM ranked_live_requests WHERE `position` > 1);--> statement-breakpoint
CREATE UNIQUE INDEX `integration_requests_live_game_idx` ON `integration_requests` (`user_id`,`provider`,`game_id`) WHERE "integration_requests"."game_id" is not null and "integration_requests"."status" <> 'cancelled';--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_user_settings` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`auto_search_enabled` integer DEFAULT true NOT NULL,
	`auto_download_enabled` integer DEFAULT false NOT NULL,
	`notification_preferences` text,
	`search_interval_hours` integer DEFAULT 6 NOT NULL,
	`igdb_rate_limit_per_second` integer DEFAULT 3 NOT NULL,
	`download_rules` text,
	`last_auto_search` integer,
	`xrel_scene_releases` integer DEFAULT true NOT NULL,
	`xrel_p2p_releases` integer DEFAULT false NOT NULL,
	`auto_search_unreleased` integer DEFAULT false NOT NULL,
	`upgrade_policy` text DEFAULT 'notify' NOT NULL,
	`steam_sync_failures` integer DEFAULT 0 NOT NULL,
	`steam_sync_enabled` integer DEFAULT false NOT NULL,
	`steam_sync_interval_hours` integer DEFAULT 24 NOT NULL,
	`last_steam_sync` integer,
	`preferred_release_groups` text,
	`filter_by_preferred_groups` integer DEFAULT false NOT NULL,
	`release_name_blacklist` text,
	`release_scoring_enabled` integer DEFAULT false NOT NULL,
	`release_scoring_profile` text,
	`preferred_platform` text,
	`hide_adult_content` integer DEFAULT true NOT NULL,
	`hide_age_restricted_content` integer DEFAULT true NOT NULL,
	`hide_shelved_by_default` integer DEFAULT true NOT NULL,
	`hide_owned_in_has_results` integer DEFAULT true NOT NULL,
	`enable_post_processing` integer DEFAULT false NOT NULL,
	`auto_unpack` integer DEFAULT false NOT NULL,
	`rename_pattern` text DEFAULT '{Platform}/{Title} ({Region})' NOT NULL,
	`overwrite_existing` integer DEFAULT false NOT NULL,
	`transfer_mode` text DEFAULT 'hardlink' NOT NULL,
	`import_platform_ids` text DEFAULT '[]',
	`ignored_extensions` text DEFAULT '[]',
	`min_file_size` integer DEFAULT 0 NOT NULL,
	`library_root` text DEFAULT '/data' NOT NULL,
	`auto_delete_after_import` integer DEFAULT false NOT NULL,
	`sort_extras` integer DEFAULT false NOT NULL,
	`upgrade_replace_mode` text DEFAULT 'off' NOT NULL,
	`folder_for_single_files` integer DEFAULT true NOT NULL,
	`addon_subfolders` integer DEFAULT false NOT NULL,
	`telemetry_enabled` integer DEFAULT false NOT NULL,
	`quests_enabled` integer DEFAULT true NOT NULL,
	`updated_at` integer DEFAULT (strftime('%s', 'now') * 1000),
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_user_settings`("id", "user_id", "auto_search_enabled", "auto_download_enabled", "notification_preferences", "search_interval_hours", "igdb_rate_limit_per_second", "download_rules", "last_auto_search", "xrel_scene_releases", "xrel_p2p_releases", "auto_search_unreleased", "upgrade_policy", "steam_sync_failures", "steam_sync_enabled", "steam_sync_interval_hours", "last_steam_sync", "preferred_release_groups", "filter_by_preferred_groups", "release_name_blacklist", "release_scoring_enabled", "release_scoring_profile", "preferred_platform", "hide_adult_content", "hide_age_restricted_content", "hide_shelved_by_default", "hide_owned_in_has_results", "enable_post_processing", "auto_unpack", "rename_pattern", "overwrite_existing", "transfer_mode", "import_platform_ids", "ignored_extensions", "min_file_size", "library_root", "auto_delete_after_import", "sort_extras", "upgrade_replace_mode", "folder_for_single_files", "addon_subfolders", "telemetry_enabled", "quests_enabled", "updated_at") SELECT "id", "user_id", "auto_search_enabled", "auto_download_enabled", "notification_preferences", "search_interval_hours", "igdb_rate_limit_per_second", "download_rules", "last_auto_search", "xrel_scene_releases", "xrel_p2p_releases", "auto_search_unreleased", 'notify', "steam_sync_failures", "steam_sync_enabled", "steam_sync_interval_hours", "last_steam_sync", "preferred_release_groups", "filter_by_preferred_groups", "release_name_blacklist", "release_scoring_enabled", "release_scoring_profile", "preferred_platform", "hide_adult_content", "hide_age_restricted_content", "hide_shelved_by_default", "hide_owned_in_has_results", "enable_post_processing", "auto_unpack", "rename_pattern", "overwrite_existing", "transfer_mode", "import_platform_ids", "ignored_extensions", "min_file_size", "library_root", "auto_delete_after_import", "sort_extras", 'off', 1, 0, "telemetry_enabled", 1, "updated_at" FROM `user_settings`;--> statement-breakpoint
DROP TABLE `user_settings`;--> statement-breakpoint
ALTER TABLE `__new_user_settings` RENAME TO `user_settings`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `user_settings_user_id_unique` ON `user_settings` (`user_id`);--> statement-breakpoint
ALTER TABLE `games` ADD `game_modes` text;--> statement-breakpoint
ALTER TABLE `games` ADD `videos` text;--> statement-breakpoint
ALTER TABLE `games` ADD `status_sync_source` text;--> statement-breakpoint
ALTER TABLE `games` ADD `installed_version_source` text;--> statement-breakpoint
ALTER TABLE `games` ADD `upgrade_policy` text;--> statement-breakpoint
ALTER TABLE `games` ADD `finish_by` text;--> statement-breakpoint
ALTER TABLE `indexers` ADD `timeout_seconds` integer;--> statement-breakpoint
ALTER TABLE `rss_feed_items` ADD `links` text;--> statement-breakpoint
ALTER TABLE `rss_feed_items` ADD `magnet_link` text;--> statement-breakpoint
ALTER TABLE `rss_feeds` ADD `extract_links` integer DEFAULT false NOT NULL;
--> statement-breakpoint
UPDATE `games` SET `installed_version_source` = 'manual'
WHERE `installed_version` IS NOT NULL AND `installed_version` <> '';
--> statement-breakpoint
INSERT INTO `game_status_events` (`id`, `game_id`, `user_id`, `status`, `created_at`)
SELECT `id` || '-added', `id`, `user_id`,
  CASE WHEN `status` IN ('owned', 'completed') THEN 'owned' ELSE `status` END,
  COALESCE(`added_at`, CAST(strftime('%s', 'now') AS INTEGER) * 1000)
FROM `games` WHERE `user_id` IS NOT NULL;
--> statement-breakpoint
INSERT INTO `game_status_events` (`id`, `game_id`, `user_id`, `status`, `created_at`)
SELECT `id` || '-completed', `id`, `user_id`, 'completed',
  MAX(COALESCE(`completed_at`, 0), COALESCE(`added_at`, 0), 1)
FROM `games` WHERE `user_id` IS NOT NULL AND `status` = 'completed';
--> statement-breakpoint
UPDATE `user_settings` SET `rename_pattern` = CASE
  WHEN trim(`rename_pattern`) = '' THEN '{Platform}/{Title} ({Region})'
  ELSE `rename_pattern`
END
WHERE trim(`rename_pattern`) = '';
