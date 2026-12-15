CREATE TABLE `game_list_items` (
	`id` text PRIMARY KEY NOT NULL,
	`list_id` text NOT NULL,
	`game_id` text NOT NULL,
	`added_at` integer DEFAULT (strftime('%s', 'now') * 1000),
	FOREIGN KEY (`list_id`) REFERENCES `game_lists`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`game_id`) REFERENCES `games`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `game_list_items_list_game_idx` ON `game_list_items` (`list_id`,`game_id`);--> statement-breakpoint
CREATE INDEX `game_list_items_game_idx` ON `game_list_items` (`game_id`);--> statement-breakpoint
CREATE TABLE `game_lists` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`created_at` integer DEFAULT (strftime('%s', 'now') * 1000),
	`updated_at` integer DEFAULT (strftime('%s', 'now') * 1000),
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `game_lists_user_name_idx` ON `game_lists` (`user_id`,`name`);--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_api_keys` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`key_hash` text NOT NULL,
	`prefix` text NOT NULL,
	`scope` text DEFAULT 'integration:all' NOT NULL,
	`created_at` integer DEFAULT (strftime('%s', 'now') * 1000),
	`last_used_at` integer,
	`expires_at` integer,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_api_keys`("id", "user_id", "name", "key_hash", "prefix", "scope", "created_at", "last_used_at", "expires_at") SELECT "id", "user_id", "name", "key_hash", "prefix", "scope", "created_at", "last_used_at", "expires_at" FROM `api_keys`;--> statement-breakpoint
DROP TABLE `api_keys`;--> statement-breakpoint
ALTER TABLE `__new_api_keys` RENAME TO `api_keys`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `api_keys_key_hash_idx` ON `api_keys` (`key_hash`);--> statement-breakpoint
CREATE INDEX `api_keys_user_id_idx` ON `api_keys` (`user_id`);--> statement-breakpoint
ALTER TABLE `game_downloads` ADD `owner_user_id` text REFERENCES users(id);--> statement-breakpoint
ALTER TABLE `game_downloads` ADD `error_message_i18n` text;--> statement-breakpoint
ALTER TABLE `game_downloads` ADD `seerr_external_request_id` text;--> statement-breakpoint
CREATE INDEX `game_downloads_seerr_request_idx` ON `game_downloads` (`seerr_external_request_id`);--> statement-breakpoint
CREATE INDEX `game_downloads_owner_status_idx` ON `game_downloads` (`owner_user_id`,`status`);--> statement-breakpoint
ALTER TABLE `games` ADD `rawg_id` integer;--> statement-breakpoint
ALTER TABLE `games` ADD `rawg_slug` text;--> statement-breakpoint
ALTER TABLE `games` ADD `target_operating_system` text;--> statement-breakpoint
ALTER TABLE `games` ADD `target_architecture` text;--> statement-breakpoint
ALTER TABLE `games` ADD `seerr_external_request_id` text;--> statement-breakpoint
ALTER TABLE `games` ADD `seerr_variant` text;--> statement-breakpoint
ALTER TABLE `games` ADD `seerr_cancelled` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `games` ADD `seerr_dispatching` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `games` ADD `seerr_recovery_required` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `games` ADD `proton_tier` text;--> statement-breakpoint
ALTER TABLE `games` ADD `deck_status` text;--> statement-breakpoint
ALTER TABLE `games` ADD `linux_compat_checked_at` integer;--> statement-breakpoint
CREATE UNIQUE INDEX `games_seerr_external_request_id_unique` ON `games` (`seerr_external_request_id`);--> statement-breakpoint
ALTER TABLE `import_task_items` ADD `error_message_i18n` text;--> statement-breakpoint
ALTER TABLE `import_tasks` ADD `error_message_i18n` text;--> statement-breakpoint
ALTER TABLE `integration_requests` ADD `download_id` text REFERENCES game_downloads(id);--> statement-breakpoint
ALTER TABLE `integration_requests` ADD `attempted_at` integer DEFAULT (strftime('%s', 'now') * 1000);--> statement-breakpoint
ALTER TABLE `notifications` ADD `message_i18n` text;--> statement-breakpoint
ALTER TABLE `platform_mappings` ADD `romm_platform_slug` text;--> statement-breakpoint
ALTER TABLE `rss_feeds` ADD `error_message_i18n` text;--> statement-breakpoint
ALTER TABLE `user_settings` ADD `release_scoring_enabled` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `user_settings` ADD `release_scoring_profile` text;--> statement-breakpoint
ALTER TABLE `user_settings` ADD `linux_auto_search_policy` text DEFAULT 'off' NOT NULL;