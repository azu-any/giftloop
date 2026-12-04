CREATE TABLE `exclusions` (
	`id` text PRIMARY KEY NOT NULL,
	`draw_id` text NOT NULL,
	`participant_id` text NOT NULL,
	`excluded_participant_id` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`draw_id`) REFERENCES `draws`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`participant_id`) REFERENCES `participants`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`excluded_participant_id`) REFERENCES `participants`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_exclusions_draw_id` ON `exclusions` (`draw_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `uq_exclusions_draw_pair` ON `exclusions` (`draw_id`,`participant_id`,`excluded_participant_id`);--> statement-breakpoint
CREATE TABLE `qa_messages` (
	`id` text PRIMARY KEY NOT NULL,
	`draw_id` text NOT NULL,
	`recipient_id` text NOT NULL,
	`sender_role` text NOT NULL,
	`body` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`draw_id`) REFERENCES `draws`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`recipient_id`) REFERENCES `participants`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_qa_messages_draw_recipient` ON `qa_messages` (`draw_id`,`recipient_id`,`created_at`);