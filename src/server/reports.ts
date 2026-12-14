import { and, desc, gte, inArray, lte } from "drizzle-orm";
import type { Db } from "@/db/client";
import { menus, orderItems, orders, productions, type PaymentMethod } from "@/db/schema";
import { addDays } from "@/lib/dates";
import {
  dailySeries,
  summarizePayments,
  summarizeSales,
  summarizeServices,
  summarizeSizes,
  type DayRow,
  type PaymentSummary,
  type SalesSummary,
  type ServiceSummary,
  type SizeRow,
} from "@/lib/report";
import { assertUser } from "./errors";
import { toAdminOrders, type AdminOrder } from "./orders";

const PAID = inArray(orders.status, ["LUNAS", "SELESAI"]);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function paidBetween(from: string, to: string) {
  assertUser(DATE_RE.test(from) && DATE_RE.test(to), "Format tanggal tidak valid");
  assertUser(from <= to, "Tanggal awal harus sebelum tanggal akhir");
  return and(PAID, gte(orders.paidDate, from), lte(orders.paidDate, to));
}

export type PeriodReport = {
  startDate: string;
  endDate: string;
  orders: number;
  sales: SalesSummary;
  sizes: SizeRow[];
  payments: PaymentSummary;
  services: ServiceSummary;
  /** Botol diproduksi & biaya bahannya dalam periode ini. */
  produced: { bottles: number; cost: number };
  days: DayRow[];
};

async function periodReport(db: Db, startDate: string, endDate: string): Promise<PeriodReport> {
  const paid = await db
    .select({ id: orders.id, paymentMethod: orders.paymentMethod, total: orders.total, serviceType: orders.serviceType, paidDate: orders.paidDate })
    .from(orders)
    .where(paidBetween(startDate, endDate));
  const items = paid.length ? await db.select().from(orderItems).where(inArray(orderItems.orderId, paid.map((o) => o.id))) : [];
  const made = await db
    .select({ bottles: productions.bottles, cost: productions.cost })
    .from(productions)
    .where(and(gte(productions.businessDate, startDate), lte(productions.businessDate, endDate)));
  const sizeOf = new Map((await db.select({ id: menus.id, sizeMl: menus.sizeMl }).from(menus)).map((m) => [m.id, m.sizeMl]));
  const dates: string[] = [];
  for (let d = startDate; d <= endDate; d = addDays(d, 1)) dates.push(d);
  return {
    startDate,
    endDate,
    orders: paid.length,
    sales: summarizeSales(items),
    sizes: summarizeSizes(items, sizeOf),
    payments: summarizePayments(paid),
    services: summarizeServices(paid, items),
    produced: {
      bottles: made.reduce((s, m) => s + m.bottles, 0),
      cost: Math.round(made.reduce((s, m) => s + m.cost, 0)),
    },
    days: dailySeries(dates, paid, items),
  };
}

export function getDailyReport(db: Db, date: string): Promise<PeriodReport> {
  assertUser(DATE_RE.test(date), "Format tanggal tidak valid");
  return periodReport(db, date, date);
}

/** 30 hari yang berakhir di `endDate` (termasuk). */
export function getThirtyDayReport(db: Db, endDate: string): Promise<PeriodReport> {
  assertUser(DATE_RE.test(endDate), "Format tanggal tidak valid");
  return periodReport(db, addDays(endDate, -29), endDate);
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
