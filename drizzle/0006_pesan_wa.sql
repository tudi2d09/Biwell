ALTER TABLE "orders" ADD COLUMN "via_whatsapp" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "whatsapp_confirmed_at" timestamp with time zone;