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
/** PICKUP = ambil di toko (termasuk beli langsung di toko), DELIVERY = diantar ke alamat pembeli. */
export const serviceType = pgEnum("service_type", ["PICKUP", "DELIVERY"]);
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
  shopName: text("shop_name").notNull().default("Biwell Shot"),
  logoImageId: uuid("logo_image_id").references(() => images.id, { onDelete: "set null" }),
  qrisImageId: uuid("qris_image_id").references(() => images.id, { onDelete: "set null" }),
  paperWidth: integer("paper_width").notNull().default(58),
  autoPrint: boolean("auto_print").notNull().default(true),
  /** false = toko tutup: pembeli tidak bisa memesan. */
  isOpen: boolean("is_open").notNull().default(true),
  /** Nomor WhatsApp Business toko (format 62…), untuk tombol chat dari pembeli. */
  whatsappNumber: text("whatsapp_number"),
  /** Waktu toko terakhir ditutup (untuk memilih pesan "buka besok" / "sebentar lagi siap"). */
  closedAt: timestamp("closed_at", { withTimezone: true }),
  /** Jadwal buka/tutup otomatis (WITA, setiap hari). */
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
  /** Harga beli (Rp) untuk `purchaseQty` satuan, seperti di nota belanja. */
  purchasePrice: numeric("purchase_price", { precision: 14, scale: 2, mode: "number" }).notNull(),
  purchaseQty: numeric("purchase_qty", { precision: 14, scale: 3, mode: "number" }).notNull(),
  /** Harga per satuan = harga beli ÷ isi beli. Disimpan agar mudah dihitung. */
  pricePerUnit: numeric("price_per_unit", { precision: 14, scale: 4, mode: "number" }).notNull(),
  lowStockThreshold: numeric("low_stock_threshold", {
    precision: 14,
    scale: 3,
    mode: "number",
  }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Produk yang dijual: satu baris per ukuran botol (lihat src/lib/sizes.ts).
 * Resep dicatat per batch produksi: HPP per botol = biaya bahan satu batch ÷ botol per batch.
 */
export const menus = pgTable("menus", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  /** Isi botol dalam ml. Satu ukuran satu produk. */
  sizeMl: integer("size_ml").notNull().unique(),
  /** Deskripsi singkat untuk pembeli (opsional). */
  description: text("description"),
  imageId: uuid("image_id").references(() => images.id, { onDelete: "set null" }),
  active: boolean("active").notNull().default(true),
  /** Harga jual per botol (Rp), diatur di halaman Harga Produk. */
  price: integer("price").notNull().default(0),
  /** Jumlah botol yang dihasilkan satu batch resep. */
  batchYield: integer("batch_yield").notNull().default(1),
  /** Botol siap jual. Bertambah saat produksi dicatat, berkurang saat pesanan lunas. */
  stock: integer("stock").notNull().default(0),
  /** Peringatan stok botol menipis. */
  lowStockThreshold: integer("low_stock_threshold").notNull().default(10),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Takaran bahan untuk SATU BATCH produksi. */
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

/** Catatan produksi: menambah stok botol dan mengurangi stok bahan sesuai resep. */
export const productions = pgTable("productions", {
  id: serial("id").primaryKey(),
  menuId: integer("menu_id")
    .notNull()
    .references(() => menus.id, { onDelete: "cascade" }),
  businessDate: date("business_date", { mode: "string" }).notNull(),
  batches: numeric("batches", { precision: 10, scale: 2, mode: "number" }).notNull(),
  bottles: integer("bottles").notNull(),
  /** Biaya bahan seluruh produksi ini (Rp). */
  cost: numeric("cost", { precision: 14, scale: 2, mode: "number" }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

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
    /** Pesanan lewat WhatsApp: baru masuk ke toko setelah pembeli menekan tombol kirim ke WhatsApp. */
    viaWhatsapp: boolean("via_whatsapp").notNull().default(false),
    whatsappConfirmedAt: timestamp("whatsapp_confirmed_at", { withTimezone: true }),
    /** Alamat antar, wajib bila serviceType = DELIVERY. */
    deliveryAddress: text("delivery_address"),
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
  /** HPP per botol saat dipesan, untuk laporan laba. */
  unitCost: numeric("unit_cost", { precision: 14, scale: 2, mode: "number" }).notNull().default(0),
  quantity: integer("quantity").notNull(),
});

export type Settings = typeof settings.$inferSelect;
export type Ingredient = typeof ingredients.$inferSelect;
export type Menu = typeof menus.$inferSelect;
export type Order = typeof orders.$inferSelect;
export type OrderItem = typeof orderItems.$inferSelect;
export type Production = typeof productions.$inferSelect;
