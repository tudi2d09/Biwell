import { and, desc, eq, gte, inArray, lte } from "drizzle-orm";
import type { Db } from "@/db/client";
import { menus, orderItems, orders, type PaymentMethod } from "@/db/schema";
import { addDays } from "@/lib/dates";
import { rankMenus, summarizePayments, type MenuSales, type PaymentSummary } from "@/lib/report";
import { assertUser } from "./errors";
import { toAdminOrders, type AdminOrder } from "./orders";

const PAID = inArray(orders.status, ["LUNAS", "SELESAI"]);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function paidBetween(from: string, to: string) {
  assertUser(DATE_RE.test(from) && DATE_RE.test(to), "Format tanggal tidak valid");
  assertUser(from <= to, "Tanggal awal harus sebelum tanggal akhir");
  return and(PAID, gte(orders.paidDate, from), lte(orders.paidDate, to));
}

async function salesBetween(db: Db, from: string, to: string) {
  const paid = await db
    .select({ id: orders.id, paymentMethod: orders.paymentMethod, total: orders.total })
    .from(orders)
    .where(paidBetween(from, to));
  const items = paid.length
    ? await db.select().from(orderItems).where(inArray(orderItems.orderId, paid.map((o) => o.id)))
    : [];
  return { paid, items };
}

export async function getDailyReport(
  db: Db,
  date: string,
): Promise<{ date: string; payments: PaymentSummary; menuRanking: MenuSales[] }> {
  const { paid, items } = await salesBetween(db, date, date);
  return { date, payments: summarizePayments(paid), menuRanking: rankMenus(items, []) };
}

export async function getThirtyDayReport(
  db: Db,
  endDate: string,
): Promise<{
  startDate: string;
  endDate: string;
  payments: PaymentSummary;
  ranking: MenuSales[];
  best: MenuSales | null;
  worst: MenuSales | null;
}> {
  assertUser(DATE_RE.test(endDate), "Format tanggal tidak valid");
  const startDate = addDays(endDate, -29);
  const { paid, items } = await salesBetween(db, startDate, endDate);
  const active = await db.select({ id: menus.id, name: menus.name }).from(menus).where(eq(menus.active, true));
  const ranking = rankMenus(items, active);
  return {
    startDate,
    endDate,
    payments: summarizePayments(paid),
    ranking,
    best: ranking[0] ?? null,
    worst: ranking.at(-1) ?? null,
  };
}

export async function getPaymentHistory(
  db: Db,
  opts: { from: string; to: string; method?: PaymentMethod },
): Promise<{ summary: PaymentSummary; orders: AdminOrder[] }> {
  const range = paidBetween(opts.from, opts.to);
  const all = await db.select().from(orders).where(range).orderBy(desc(orders.paidAt));
  const filtered = opts.method ? all.filter((o) => o.paymentMethod === opts.method) : all;
  return { summary: summarizePayments(all), orders: await toAdminOrders(db, filtered) };
}
