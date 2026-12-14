import type { PaymentMethod, ServiceType } from "@/db/schema";
import { round2 } from "./money";

export type PaymentSummary = {
  cash: { total: number; count: number };
  qris: { total: number; count: number };
  grandTotal: number;
};

/** Total uang masuk dipisah per metode pembayaran. */
export function summarizePayments(orders: Array<{ paymentMethod: PaymentMethod; total: number }>): PaymentSummary {
  const s: PaymentSummary = { cash: { total: 0, count: 0 }, qris: { total: 0, count: 0 }, grandTotal: 0 };
  for (const o of orders) {
    const bucket = o.paymentMethod === "CASH" ? s.cash : s.qris;
    bucket.total += o.total;
    bucket.count += 1;
    s.grandTotal += o.total;
  }
  return s;
}

export type SalesSummary = {
  /** Botol terjual. */
  bottles: number;
  /** Pendapatan = jumlah harga jual × botol. */
  revenue: number;
  /** HPP botol yang terjual (memakai HPP saat dipesan). */
  cost: number;
  /** Laba kotor = pendapatan − HPP. */
  profit: number;
};

export function summarizeSales(items: Array<{ quantity: number; unitPrice: number; unitCost: number }>): SalesSummary {
  let bottles = 0;
  let revenue = 0;
  let cost = 0;
  for (const i of items) {
    bottles += i.quantity;
    revenue += i.quantity * i.unitPrice;
    cost += i.quantity * i.unitCost;
  }
  cost = Math.round(round2(cost));
  return { bottles, revenue, cost, profit: revenue - cost };
}

export type SizeRow = SalesSummary & { menuId: number; sizeMl: number | null };

/** Penjualan per ukuran botol, dari yang terkecil. Ukuran yang tidak terjual tidak ikut. */
export function summarizeSizes(
  items: Array<{ menuId: number; quantity: number; unitPrice: number; unitCost: number }>,
  sizeOf: Map<number, number>,
): SizeRow[] {
  return [...new Set(items.map((i) => i.menuId))]
    .map((menuId) => ({ menuId, sizeMl: sizeOf.get(menuId) ?? null, ...summarizeSales(items.filter((i) => i.menuId === menuId)) }))
    .sort((a, b) => (a.sizeMl ?? Infinity) - (b.sizeMl ?? Infinity));
}

export type ServiceSummary = Record<ServiceType, { orders: number; bottles: number }>;

/** Jumlah pesanan & botol per cara terima (ambil di toko / diantar). */
export function summarizeServices(
  orders: Array<{ id: number; serviceType: ServiceType }>,
  items: Array<{ orderId: number; quantity: number }>,
): ServiceSummary {
  const s: ServiceSummary = { PICKUP: { orders: 0, bottles: 0 }, DELIVERY: { orders: 0, bottles: 0 } };
  const typeOf = new Map(orders.map((o) => [o.id, o.serviceType]));
  for (const o of orders) s[o.serviceType].orders += 1;
  for (const i of items) {
    const t = typeOf.get(i.orderId);
    if (t) s[t].bottles += i.quantity;
  }
  return s;
}

export type DayRow = SalesSummary & { date: string; orders: number };

/** Satu baris per tanggal dari `dates` (tanggal tanpa penjualan bernilai 0). */
export function dailySeries(
  dates: string[],
  orders: Array<{ id: number; paidDate: string | null }>,
  items: Array<{ orderId: number; quantity: number; unitPrice: number; unitCost: number }>,
): DayRow[] {
  const dateOf = new Map(orders.map((o) => [o.id, o.paidDate]));
  return dates.map((date) => {
    const ids = new Set(orders.filter((o) => o.paidDate === date).map((o) => o.id));
    return { date, orders: ids.size, ...summarizeSales(items.filter((i) => dateOf.get(i.orderId) === date && ids.has(i.orderId))) };
  });
}
