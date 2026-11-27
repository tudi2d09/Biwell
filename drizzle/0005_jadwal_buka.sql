ALTER TABLE "settings" ADD COLUMN "schedule_enabled" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "open_time" text DEFAULT '08:00' NOT NULL;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "close_time" text DEFAULT '21:00' NOT NULL;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "override_until" timestamp with time zone;