import type { PaymentMethod } from "@/db/schema";

export type PaymentSummary = {
  cash: { total: number; count: number };
  qris: { total: number; count: number };
  grandTotal: number;
};

export type MenuSales = { menuId: number; name: string; quantity: number; revenue: number };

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

/**
 * Peringkat menu menurut porsi terjual (seri → pendapatan, lalu nama).
 * Menu di `includeMenus` yang tidak terjual ikut dengan jumlah 0.
 */
export function rankMenus(
  items: Array<{ menuId: number; menuName: string; quantity: number; unitPrice: number }>,
  includeMenus: Array<{ id: number; name: string }>,
): MenuSales[] {
  const byMenu = new Map<number, MenuSales>();
  for (const m of includeMenus) byMenu.set(m.id, { menuId: m.id, name: m.name, quantity: 0, revenue: 0 });
  for (const i of items) {
    const row = byMenu.get(i.menuId) ?? { menuId: i.menuId, name: i.menuName, quantity: 0, revenue: 0 };
    row.quantity += i.quantity;
    row.revenue += i.quantity * i.unitPrice;
    byMenu.set(i.menuId, row);
  }
  return [...byMenu.values()].sort(
    (a, b) => b.quantity - a.quantity || b.revenue - a.revenue || a.name.localeCompare(b.name, "id"),
  );
}
