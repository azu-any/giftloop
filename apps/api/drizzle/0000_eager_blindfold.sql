CREATE TABLE `app_settings` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `draws` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`budget` text,
	`event_date` text,
	`notes` text,
	`admin_token_hash` text NOT NULL,
	`admin_passcode_hash` text,
	`status` text DEFAULT 'draft' NOT NULL,
	`drawn_at` integer,
	`emergency_revealed_at` integer,
	`expires_at` integer NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `draws_admin_token_hash_unique` ON `draws` (`admin_token_hash`);--> statement-breakpoint
CREATE INDEX `idx_draws_expires_at` ON `draws` (`expires_at`);--> statement-breakpoint
CREATE TABLE `participants` (
	`id` text PRIMARY KEY NOT NULL,
	`draw_id` text NOT NULL,
	`name` text NOT NULL,
	`email` text,
	`phone` text,
	`invite_token` text NOT NULL,
	`assigned_to_id` text,
	`viewed_at` integer,
	`wishlist_updated_at` integer,
	`last_notified_giver_at` integer,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`draw_id`) REFERENCES `draws`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`assigned_to_id`) REFERENCES `participants`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `participants_invite_token_unique` ON `participants` (`invite_token`);--> statement-breakpoint
CREATE INDEX `idx_participants_draw_id` ON `participants` (`draw_id`);--> statement-breakpoint
CREATE INDEX `idx_participants_assigned_to_id` ON `participants` (`assigned_to_id`);--> statement-breakpoint
CREATE TABLE `push_subscriptions` (
	`id` text PRIMARY KEY NOT NULL,
	`participant_id` text NOT NULL,
	`endpoint` text NOT NULL,
	`p256dh` text NOT NULL,
	`auth` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`participant_id`) REFERENCES `participants`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_push_subscriptions_participant_endpoint` ON `push_subscriptions` (`participant_id`,`endpoint`);--> statement-breakpoint
CREATE TABLE `wishlist_items` (
	`id` text PRIMARY KEY NOT NULL,
	`participant_id` text NOT NULL,
	`title` text NOT NULL,
	`url` text,
	`price_hint` text,
	`notes` text,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`participant_id`) REFERENCES `participants`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_wishlist_items_participant_id` ON `wishlist_items` (`participant_id`);