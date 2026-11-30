import {
  boolean,
  customType,
  date,
  integer,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

const bytea = customType<{ data: Uint8Array; driverData: Uint8Array }>({
  dataType() {
    return "bytea";
  },
});

import { UNITS, type Unit } from "@/lib/units";

export { UNITS, type Unit };

export const ingredientUnit = pgEnum("ingredient_unit", UNITS);
export const serviceType = pgEnum("service_type", ["DINE_IN", "TAKEAWAY"]);
export const paymentMethod = pgEnum("payment_method", ["CASH", "QRIS"]);
export const orderStatus = pgEnum("order_status", [
  "MENUNGGU_BAYAR",
  "LUNAS",
  "SELESAI",
  "BATAL",
]);
export const orderSource = pgEnum("order_source", ["PEMBELI", "KASIR"]);

export type ServiceType = (typeof serviceType.enumValues)[number];
export type PaymentMethod = (typeof paymentMethod.enumValues)[number];
export type OrderStatus = (typeof orderStatus.enumValues)[number];
export type OrderSource = (typeof orderSource.enumValues)[number];

export const images = pgTable("images", {
  id: uuid("id").primaryKey().defaultRandom(),
  mime: text("mime").notNull(),
  data: bytea("data").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const settings = pgTable("settings", {
  id: integer("id").primaryKey(),
  shopName: text("shop_name").notNull().default("YANBENJO"),
  logoImageId: uuid("logo_image_id").references(() => images.id, { onDelete: "set null" }),
  qrisImageId: uuid("qris_image_id").references(() => images.id, { onDelete: "set null" }),
  paperWidth: integer("paper_width").notNull().default(58),
  autoPrint: boolean("auto_print").notNull().default(true),
  /** false = warung tutup: pembeli tidak bisa memesan. */
  isOpen: boolean("is_open").notNull().default(true),
  /** Nomor WhatsApp Business warung (format 62…), untuk tombol chat dari pembeli. */
  whatsappNumber: text("whatsapp_number"),
  /** Waktu warung terakhir ditutup (untuk memilih pesan "buka besok" / "sebentar lagi siap"). */
  closedAt: timestamp("closed_at", { withTimezone: true }),
  /** Jadwal buka/tutup otomatis (WIB, setiap hari). */
  scheduleEnabled: boolean("schedule_enabled").notNull().default(false),
  openTime: text("open_time").notNull().default("08:00"),
  closeTime: text("close_time").notNull().default("21:00"),
  /** Tombol buka/tutup manual menimpa jadwal sampai waktu ini. */
  overrideUntil: timestamp("override_until", { withTimezone: true }),
});

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const ingredients = pgTable("ingredients", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  unit: ingredientUnit("unit").notNull(),
  stock: numeric("stock", { precision: 14, scale: 3, mode: "number" }).notNull(),
  pricePerUnit: numeric("price_per_unit", { precision: 14, scale: 4, mode: "number" }).notNull(),
  /** Tidak dipakai lagi sejak margin pindah ke menu (2026-11-22). Dibiarkan agar migrasi aman tanpa downtime. */
  legacyMarginPercent: numeric("margin_percent", { precision: 6, scale: 2, mode: "number" })
    .notNull()
    .default(10),
  lowStockThreshold: numeric("low_stock_threshold", {
    precision: 14,
    scale: 3,
    mode: "number",
  }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const menus = pgTable("menus", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  category: text("category"),
  /** Deskripsi singkat untuk pembeli (opsional). */
  description: text("description"),
  imageId: uuid("image_id").references(() => images.id, { onDelete: "set null" }),
  active: boolean("active").notNull().default(true),
  /** Margin menu (%) yang ditambahkan di atas HPP. */
  marginPercent: numeric("margin_percent", { precision: 6, scale: 2, mode: "number" })
    .notNull()
    .default(10),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const menuIngredients = pgTable(
  "menu_ingredients",
  {
    menuId: integer("menu_id")
      .notNull()
      .references(() => menus.id, { onDelete: "cascade" }),
    ingredientId: integer("ingredient_id")
      .notNull()
      .references(() => ingredients.id, { onDelete: "restrict" }),
    quantity: numeric("quantity", { precision: 14, scale: 3, mode: "number" }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.menuId, t.ingredientId] })],
);

export const orders = pgTable(
  "orders",
  {
    id: serial("id").primaryKey(),
    publicToken: text("public_token").notNull().unique(),
    businessDate: date("business_date", { mode: "string" }).notNull(),
    dailyNumber: integer("daily_number").notNull(),
    customerName: text("customer_name").notNull(),
    /** Nomor WhatsApp pembeli (format 62…), opsional. */
    customerPhone: text("customer_phone"),
    /** Pesanan lewat WhatsApp: baru masuk ke warung setelah pembeli menekan tombol kirim ke WhatsApp. */
    viaWhatsapp: boolean("via_whatsapp").notNull().default(false),
    whatsappConfirmedAt: timestamp("whatsapp_confirmed_at", { withTimezone: true }),
    note: text("note"),
    serviceType: serviceType("service_type").notNull(),
    paymentMethod: paymentMethod("payment_method").notNull(),
    status: orderStatus("status").notNull().default("MENUNGGU_BAYAR"),
    source: orderSource("source").notNull(),
    total: integer("total").notNull(),
    cashReceived: integer("cash_received"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    paidDate: date("paid_date", { mode: "string" }),
  },
  (t) => [unique("orders_daily_number").on(t.businessDate, t.dailyNumber)],
);

export const orderItems = pgTable("order_items", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  menuId: integer("menu_id").notNull(),
  menuName: text("menu_name").notNull(),
  unitPrice: integer("unit_price").notNull(),
  quantity: integer("quantity").notNull(),
});

export type Settings = typeof settings.$inferSelect;
export type Ingredient = typeof ingredients.$inferSelect;
export type Menu = typeof menus.$inferSelect;
export type Order = typeof orders.$inferSelect;
export type OrderItem = typeof orderItems.$inferSelect;
