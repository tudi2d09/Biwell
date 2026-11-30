import { randomBytes } from "node:crypto";
import { and, desc, eq, inArray, isNotNull, lt, or, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import {
  ingredients,
  menuIngredients,
  orderItems,
  orders,
  orderSource,
  paymentMethod,
  serviceType,
  type Order,
  type OrderSource,
  type OrderStatus,
  type PaymentMethod,
  type ServiceType,
} from "@/db/schema";
import { wibDate } from "@/lib/dates";
import { formatQuantity } from "@/lib/money";
import { normalizeWaNumber } from "@/lib/whatsapp";
import { formatOrderNumber } from "@/lib/order-number";
import { assertUser, UserError } from "./errors";
import { imageUrl } from "./images";
import { getMenusForOrder } from "./menus";
import { getSettings, getShopStatus } from "./settings";

export type CreateOrderInput = {
  customerName: string;
  /** Nomor WhatsApp pembeli, opsional; ditulis bebas (08…, +62…). */
  customerPhone?: string | null;
  /** Pesan lewat WhatsApp: wajib nomor WA, selalu dibungkus, masuk ke warung setelah dikonfirmasi. */
  viaWhatsapp?: boolean;
  note?: string | null;
  serviceType: ServiceType;
  paymentMethod: PaymentMethod;
  source: OrderSource;
  items: Array<{ menuId: number; quantity: number }>;
};

export type AdminOrderItem = { menuId: number; menuName: string; unitPrice: number; quantity: number };
export type AdminOrder = Order & { number: string; items: AdminOrderItem[] };

export type PublicOrder = {
  number: string;
  customerName: string;
  note: string | null;
  serviceType: ServiceType;
  paymentMethod: PaymentMethod;
  status: OrderStatus;
  total: number;
  items: Array<{ name: string; quantity: number; unitPrice: number }>;
  createdAt: Date;
  qrisImageUrl: string | null;
  /** Nama dan nomor WhatsApp warung untuk tombol "Chat warung". */
  shopName: string;
  shopWhatsapp: string | null;
  /** Pesan lewat WhatsApp dan apakah sudah dikirim (dikonfirmasi) ke warung. */
  viaWhatsapp: boolean;
  whatsappConfirmed: boolean;
};

const MAX_QTY = 99;

function isUniqueViolation(err: unknown): boolean {
  for (let e = err as { code?: string; cause?: unknown } | undefined; e; e = e.cause as typeof e) {
    if (e.code === "23505") return true;
  }
  return false;
}

export async function createOrder(
  db: Db,
  input: CreateOrderInput,
  now: Date = new Date(),
): Promise<{ id: number; publicToken: string; number: string }> {
  const customerName = (input.customerName ?? "").trim();
  assertUser(customerName.length > 0, "Nama pemesan wajib diisi");
  assertUser(customerName.length <= 40, "Nama pemesan maksimal 40 karakter");
  const note = (input.note ?? "").trim() || null;
  let customerPhone: string | null;
  try {
    customerPhone = normalizeWaNumber(input.customerPhone);
  } catch (err) {
    throw new UserError((err as Error).message);
  }
  assertUser(!note || note.length <= 200, "Catatan khusus maksimal 200 karakter");
  assertUser(serviceType.enumValues.includes(input.serviceType), "Pilih makan di tempat atau dibungkus");
  assertUser(paymentMethod.enumValues.includes(input.paymentMethod), "Pilih metode pembayaran Cash atau QRIS");
  assertUser(orderSource.enumValues.includes(input.source), "Sumber pesanan tidak dikenal");
  assertUser(Array.isArray(input.items) && input.items.length > 0, "Pilih minimal satu menu");
  const viaWhatsapp = input.viaWhatsapp === true;
  if (viaWhatsapp) {
    assertUser(customerPhone, "Nomor WhatsApp wajib diisi untuk pesan lewat WhatsApp");
    assertUser((await getSettings(db)).whatsappNumber, "Maaf kak, warung belum bisa menerima pesanan lewat WhatsApp");
  }
  // Pesanan lewat WhatsApp selalu dibungkus.
  const finalServiceType: ServiceType = viaWhatsapp ? "TAKEAWAY" : input.serviceType;
  if (input.source === "PEMBELI") {
    assertUser((await getShopStatus(db, now)).isOpen, "Maaf kak, warung sedang tutup. Silakan pesan saat kami buka.");
  }

  // Gabungkan item dengan menu yang sama.
  const qtyByMenu = new Map<number, number>();
  for (const item of input.items) {
    assertUser(
      Number.isInteger(item.quantity) && item.quantity >= 1 && item.quantity <= MAX_QTY,
      `Jumlah per menu harus 1 sampai ${MAX_QTY}`,
    );
    qtyByMenu.set(item.menuId, (qtyByMenu.get(item.menuId) ?? 0) + item.quantity);
  }
  for (const q of qtyByMenu.values()) assertUser(q <= MAX_QTY, `Jumlah per menu harus 1 sampai ${MAX_QTY}`);

  const menuInfo = await getMenusForOrder(db, [...qtyByMenu.keys()]);
  const lines = [...qtyByMenu].map(([menuId, quantity]) => {
    const m = menuInfo.get(menuId);
    if (!m || !m.active) throw new UserError("Ada menu yang tidak tersedia, silakan muat ulang halaman");
    if (!m.available) throw new UserError(`Maaf, ${m.name} sedang habis`);
    return { menuId, menuName: m.name, unitPrice: m.price, quantity };
  });
  const total = lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0);
  const businessDate = wibDate(now);
  const publicToken = randomBytes(24).toString("base64url");

  for (let attempt = 0; ; attempt++) {
    try {
      return await db.transaction(async (tx) => {
        const [{ max }] = await tx
          .select({ max: sql<number>`coalesce(max(${orders.dailyNumber}), 0)` })
          .from(orders)
          .where(eq(orders.businessDate, businessDate));
        const dailyNumber = Number(max) + 1;
        const [row] = await tx
          .insert(orders)
          .values({
            publicToken,
            businessDate,
            dailyNumber,
            customerName,
            customerPhone,
            note,
            serviceType: finalServiceType,
            viaWhatsapp,
            paymentMethod: input.paymentMethod,
            source: input.source,
            total,
            createdAt: now,
          })
          .returning({ id: orders.id });
        await tx.insert(orderItems).values(lines.map((l) => ({ ...l, orderId: row.id })));
        return { id: row.id, publicToken, number: formatOrderNumber(dailyNumber) };
      });
    } catch (err) {
      if (attempt < 5 && isUniqueViolation(err)) continue;
      throw err;
    }
  }
}

async function loadItems(db: Db, orderIds: number[]): Promise<Map<number, AdminOrderItem[]>> {
  const map = new Map<number, AdminOrderItem[]>();
  if (orderIds.length === 0) return map;
  const rows = await db.select().from(orderItems).where(inArray(orderItems.orderId, orderIds)).orderBy(orderItems.id);
  for (const r of rows) {
    const list = map.get(r.orderId) ?? [];
    list.push({ menuId: r.menuId, menuName: r.menuName, unitPrice: r.unitPrice, quantity: r.quantity });
    map.set(r.orderId, list);
  }
  return map;
}

export async function toAdminOrders(db: Db, rows: Order[]): Promise<AdminOrder[]> {
  const items = await loadItems(db, rows.map((r) => r.id));
  return rows.map((r) => ({ ...r, number: formatOrderNumber(r.dailyNumber), items: items.get(r.id) ?? [] }));
}

export async function listOrdersForAdmin(
  db: Db,
  opts: { date: string; status?: OrderStatus[] },
): Promise<AdminOrder[]> {
  // Pesanan lewat WhatsApp yang belum dikirim pembeli belum dianggap masuk.
  const visible = or(eq(orders.viaWhatsapp, false), isNotNull(orders.whatsappConfirmedAt));
  const where = opts.status?.length
    ? and(eq(orders.businessDate, opts.date), inArray(orders.status, opts.status), visible)
    : and(eq(orders.businessDate, opts.date), visible);
  const rows = await db.select().from(orders).where(where).orderBy(desc(orders.id));
  return toAdminOrders(db, rows);
}

export async function getOrderForAdmin(db: Db, id: number): Promise<AdminOrder> {
  const rows = await db.select().from(orders).where(eq(orders.id, id));
  if (rows.length === 0) throw new UserError("Pesanan tidak ditemukan");
  return (await toAdminOrders(db, rows))[0];
}

export async function getPublicOrder(db: Db, token: string): Promise<PublicOrder | null> {
  if (typeof token !== "string" || token.length < 16) return null;
  const [o] = await db.select().from(orders).where(eq(orders.publicToken, token));
  if (!o) return null;
  const items = (await loadItems(db, [o.id])).get(o.id) ?? [];
  const settings = await getSettings(db);
  return {
    number: formatOrderNumber(o.dailyNumber),
    customerName: o.customerName,
    note: o.note,
    serviceType: o.serviceType,
    paymentMethod: o.paymentMethod,
    status: o.status,
    total: o.total,
    items: items.map((i) => ({ name: i.menuName, quantity: i.quantity, unitPrice: i.unitPrice })),
    createdAt: o.createdAt,
    qrisImageUrl: o.paymentMethod === "QRIS" ? imageUrl(settings.qrisImageId) : null,
    shopName: settings.shopName,
    shopWhatsapp: settings.whatsappNumber,
    viaWhatsapp: o.viaWhatsapp,
    whatsappConfirmed: !o.viaWhatsapp || o.whatsappConfirmedAt !== null,
  };
}

/** Pembeli menekan "Kirim pesanan lewat WhatsApp": pesanan mulai masuk ke papan kasir. */
export async function confirmWhatsappOrder(db: Db, token: string, now: Date = new Date()): Promise<void> {
  const [o] = typeof token === "string" ? await db.select().from(orders).where(eq(orders.publicToken, token)) : [];
  if (!o) throw new UserError("Pesanan tidak ditemukan");
  if (!o.viaWhatsapp || o.whatsappConfirmedAt) return;
  await db.update(orders).set({ whatsappConfirmedAt: now }).where(eq(orders.id, o.id));
}

export async function markOrderPaid(
  db: Db,
  id: number,
  opts: { cashReceived?: number | null },
  now: Date = new Date(),
): Promise<{ warnings: string[] }> {
  const [order] = await db.select().from(orders).where(eq(orders.id, id));
  if (!order) throw new UserError("Pesanan tidak ditemukan");
  let cashReceived: number | null = null;
  if (order.paymentMethod === "CASH" && opts.cashReceived != null) {
    assertUser(Number.isInteger(opts.cashReceived), "Uang diterima harus angka bulat");
    assertUser(opts.cashReceived >= order.total, "Uang diterima kurang dari total");
    cashReceived = opts.cashReceived;
  }

  return db.transaction(async (tx) => {
    const updated = await tx
      .update(orders)
      .set({ status: "LUNAS", paidAt: now, paidDate: wibDate(now), cashReceived })
      .where(and(eq(orders.id, id), eq(orders.status, "MENUNGGU_BAYAR")))
      .returning({ id: orders.id });
    if (updated.length === 0) throw new UserError("Pesanan sudah diproses");

    const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, id));
    const comp = await tx
      .select()
      .from(menuIngredients)
      .where(inArray(menuIngredients.menuId, items.map((i) => i.menuId)));
    const usage = new Map<number, number>();
    for (const item of items) {
      for (const c of comp.filter((c) => c.menuId === item.menuId)) {
        usage.set(c.ingredientId, (usage.get(c.ingredientId) ?? 0) + c.quantity * item.quantity);
      }
    }
    for (const [ingredientId, amount] of usage) {
      await tx
        .update(ingredients)
        .set({ stock: sql`${ingredients.stock} - ${amount}`, updatedAt: now })
        .where(eq(ingredients.id, ingredientId));
    }
    if (usage.size === 0) return { warnings: [] };
    const negative = await tx
      .select()
      .from(ingredients)
      .where(and(inArray(ingredients.id, [...usage.keys()]), lt(ingredients.stock, 0)))
      .orderBy(ingredients.name);
    return {
      warnings: negative.map((i) => `Stok ${i.name} menjadi minus (${formatQuantity(i.stock)} ${i.unit})`),
    };
  });
}

async function transition(db: Db, id: number, from: OrderStatus, to: OrderStatus, message: string) {
  const updated = await db
    .update(orders)
    .set({ status: to })
    .where(and(eq(orders.id, id), eq(orders.status, from)))
    .returning({ id: orders.id });
  if (updated.length === 0) throw new UserError(message);
}

export function markOrderDone(db: Db, id: number): Promise<void> {
  return transition(db, id, "LUNAS", "SELESAI", "Hanya pesanan yang sudah lunas yang bisa diselesaikan");
}

export function cancelOrder(db: Db, id: number): Promise<void> {
  return transition(db, id, "MENUNGGU_BAYAR", "BATAL", "Hanya pesanan yang belum dibayar yang bisa dibatalkan");
}
