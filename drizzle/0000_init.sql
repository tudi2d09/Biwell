CREATE TYPE "public"."ingredient_unit" AS ENUM('gram', 'kg', 'ml', 'liter', 'butir', 'pcs');--> statement-breakpoint
CREATE TYPE "public"."order_source" AS ENUM('PEMBELI', 'KASIR');--> statement-breakpoint
CREATE TYPE "public"."order_status" AS ENUM('MENUNGGU_BAYAR', 'LUNAS', 'SELESAI', 'BATAL');--> statement-breakpoint
CREATE TYPE "public"."payment_method" AS ENUM('CASH', 'QRIS');--> statement-breakpoint
CREATE TYPE "public"."service_type" AS ENUM('PICKUP', 'DELIVERY');--> statement-breakpoint
CREATE TABLE "images" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"mime" text NOT NULL,
	"data" "bytea" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ingredients" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"unit" "ingredient_unit" NOT NULL,
	"stock" numeric(14, 3) NOT NULL,
	"purchase_price" numeric(14, 2) NOT NULL,
	"purchase_qty" numeric(14, 3) NOT NULL,
	"price_per_unit" numeric(14, 4) NOT NULL,
	"low_stock_threshold" numeric(14, 3) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ingredients_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "menu_ingredients" (
	"menu_id" integer NOT NULL,
	"ingredient_id" integer NOT NULL,
	"quantity" numeric(14, 3) NOT NULL,
	CONSTRAINT "menu_ingredients_menu_id_ingredient_id_pk" PRIMARY KEY("menu_id","ingredient_id")
);
--> statement-breakpoint
CREATE TABLE "menus" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"image_id" uuid,
	"active" boolean DEFAULT true NOT NULL,
	"price" integer DEFAULT 0 NOT NULL,
	"batch_yield" integer DEFAULT 1 NOT NULL,
	"stock" integer DEFAULT 0 NOT NULL,
	"low_stock_threshold" integer DEFAULT 10 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "order_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"order_id" integer NOT NULL,
	"menu_id" integer NOT NULL,
	"menu_name" text NOT NULL,
	"unit_price" integer NOT NULL,
	"unit_cost" numeric(14, 2) DEFAULT 0 NOT NULL,
	"quantity" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "orders" (
	"id" serial PRIMARY KEY NOT NULL,
	"public_token" text NOT NULL,
	"business_date" date NOT NULL,
	"daily_number" integer NOT NULL,
	"customer_name" text NOT NULL,
	"customer_phone" text,
	"via_whatsapp" boolean DEFAULT false NOT NULL,
	"whatsapp_confirmed_at" timestamp with time zone,
	"delivery_address" text,
	"note" text,
	"service_type" "service_type" NOT NULL,
	"payment_method" "payment_method" NOT NULL,
	"status" "order_status" DEFAULT 'MENUNGGU_BAYAR' NOT NULL,
	"source" "order_source" NOT NULL,
	"total" integer NOT NULL,
	"cash_received" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"paid_at" timestamp with time zone,
	"paid_date" date,
	CONSTRAINT "orders_public_token_unique" UNIQUE("public_token"),
	CONSTRAINT "orders_daily_number" UNIQUE("business_date","daily_number")
);
--> statement-breakpoint
CREATE TABLE "productions" (
	"id" serial PRIMARY KEY NOT NULL,
	"menu_id" integer NOT NULL,
	"business_date" date NOT NULL,
	"batches" numeric(10, 2) NOT NULL,
	"bottles" integer NOT NULL,
	"cost" numeric(14, 2) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "settings" (
	"id" integer PRIMARY KEY NOT NULL,
	"shop_name" text DEFAULT 'Biwell Shot' NOT NULL,
	"logo_image_id" uuid,
	"qris_image_id" uuid,
	"paper_width" integer DEFAULT 58 NOT NULL,
	"auto_print" boolean DEFAULT true NOT NULL,
	"is_open" boolean DEFAULT true NOT NULL,
	"whatsapp_number" text,
	"closed_at" timestamp with time zone,
	"schedule_enabled" boolean DEFAULT false NOT NULL,
	"open_time" text DEFAULT '08:00' NOT NULL,
	"close_time" text DEFAULT '21:00' NOT NULL,
	"override_until" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" serial PRIMARY KEY NOT NULL,
	"username" text NOT NULL,
	"password_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_username_unique" UNIQUE("username")
);
--> statement-breakpoint
ALTER TABLE "menu_ingredients" ADD CONSTRAINT "menu_ingredients_menu_id_menus_id_fk" FOREIGN KEY ("menu_id") REFERENCES "public"."menus"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "menu_ingredients" ADD CONSTRAINT "menu_ingredients_ingredient_id_ingredients_id_fk" FOREIGN KEY ("ingredient_id") REFERENCES "public"."ingredients"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "menus" ADD CONSTRAINT "menus_image_id_images_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."images"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "productions" ADD CONSTRAINT "productions_menu_id_menus_id_fk" FOREIGN KEY ("menu_id") REFERENCES "public"."menus"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "settings" ADD CONSTRAINT "settings_logo_image_id_images_id_fk" FOREIGN KEY ("logo_image_id") REFERENCES "public"."images"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "settings" ADD CONSTRAINT "settings_qris_image_id_images_id_fk" FOREIGN KEY ("qris_image_id") REFERENCES "public"."images"("id") ON DELETE set null ON UPDATE no action;