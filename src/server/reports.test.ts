import { beforeEach, describe, expect, it } from "vitest";
import { createTestDb } from "@/db/test-db";
import type { Db } from "@/db/client";
import { createIngredient } from "./ingredients";
import { createMenu } from "./menus";
import { cancelOrder, createOrder, markOrderDone, markOrderPaid, type CreateOrderInput } from "./orders";
import { getDailyReport, getPaymentHistory, getThirtyDayReport } from "./reports";

let db: Db;
let nasiAyam: number;
let esTeh: number;
let tempe: number;

async function paidOrder(menuId: number, qty: number, method: "CASH" | "QRIS", paidAt: Date) {
  const input: CreateOrderInput = {
    customerName: "Budi",
    serviceType: "TAKEAWAY",
    paymentMethod: method,
    source: "PEMBELI",
    items: [{ menuId, quantity: qty }],
  };
  const { id } = await createOrder(db, input, paidAt);
  await markOrderPaid(db, id, {}, paidAt);
  return id;
}

beforeEach(async () => {
  db = await createTestDb();
  const bahan = (await createIngredient(db, { name: "Bahan", unit: "gram", stock: 1_000_000, pricePerUnit: 1, lowStockThreshold: 0 })).id;
  const mk = (name: string, qty: number) =>
    createMenu(db, { name, category: null, imageId: null, active: true, marginPercent: 0, composition: [{ ingredientId: bahan, quantity: qty }] });
  nasiAyam = await mk("Nasi Ayam", 27000); // Rp27.000
  esTeh = await mk("Es Teh", 5000); // Rp5.000
  tempe = await mk("Tempe", 3000); // Rp3.000
});

const D = "2026-11-17";
const NOON = new Date("2026-11-17T05:00:00Z");

describe("laporan harian", () => {
  it("memisahkan Cash dan QRIS, hanya pesanan lunas/selesai", async () => {
    await paidOrder(nasiAyam, 1, "CASH", NOON);
    const done = await paidOrder(nasiAyam, 2, "CASH", NOON);
    await markOrderDone(db, done);
    await paidOrder(nasiAyam, 1, "QRIS", NOON);
    await createOrder(db, { customerName: "X", serviceType: "DINE_IN", paymentMethod: "CASH", source: "PEMBELI", items: [{ menuId: esTeh, quantity: 1 }] }, NOON);
    const batal = await createOrder(db, { customerName: "Y", serviceType: "DINE_IN", paymentMethod: "CASH", source: "PEMBELI", items: [{ menuId: esTeh, quantity: 1 }] }, NOON);
    await cancelOrder(db, batal.id);

    const r = await getDailyReport(db, D);
    expect(r.payments).toEqual({ cash: { total: 81000, count: 2 }, qris: { total: 27000, count: 1 }, grandTotal: 108000 });
    expect(r.menuRanking).toEqual([{ menuId: nasiAyam, name: "Nasi Ayam", quantity: 4, revenue: 108000 }]);
  });

  it("dibayar 23.30 WIB masuk hari itu, 00.10 WIB masuk hari berikutnya", async () => {
    await paidOrder(esTeh, 1, "CASH", new Date("2026-11-17T16:30:00Z"));
    await paidOrder(esTeh, 2, "QRIS", new Date("2026-11-17T17:10:00Z"));
    expect((await getDailyReport(db, "2026-11-17")).payments.grandTotal).toBe(5000);
    expect((await getDailyReport(db, "2026-11-18")).payments.grandTotal).toBe(10000);
  });
});

describe("laporan 30 hari", () => {
  it("rentang 30 hari inklusif, menu tanpa penjualan jadi paling tidak laku", async () => {
    await paidOrder(nasiAyam, 5, "CASH", new Date("2026-10-19T05:00:00Z")); // endDate-29: masuk
    await paidOrder(esTeh, 9, "CASH", new Date("2026-10-18T05:00:00Z")); // endDate-30: tidak masuk
    await paidOrder(esTeh, 2, "QRIS", NOON);
    const r = await getThirtyDayReport(db, D);
    expect(r.startDate).toBe("2026-10-19");
    expect(r.ranking.map((m) => [m.name, m.quantity])).toEqual([
      ["Nasi Ayam", 5],
      ["Es Teh", 2],
      ["Tempe", 0],
    ]);
    expect(r.best?.name).toBe("Nasi Ayam");
    expect(r.worst?.menuId).toBe(tempe);
    expect(r.payments.cash.total).toBe(135000);
    expect(r.payments.qris.total).toBe(10000);
  });

  it("tanpa menu sama sekali → best dan worst null", async () => {
    const empty = await createTestDb();
    const r = await getThirtyDayReport(empty, D);
    expect(r.best).toBeNull();
    expect(r.worst).toBeNull();
  });
});

describe("riwayat pembayaran", () => {
  it("filter metode tidak mengubah ringkasan Cash/QRIS", async () => {
    await paidOrder(nasiAyam, 1, "CASH", NOON);
    await paidOrder(nasiAyam, 2, "CASH", NOON);
    await paidOrder(nasiAyam, 1, "QRIS", NOON);
    const h = await getPaymentHistory(db, { from: D, to: D, method: "QRIS" });
    expect(h.orders.map((o) => o.paymentMethod)).toEqual(["QRIS"]);
    expect(h.summary.cash).toEqual({ total: 81000, count: 2 });
    expect(h.summary.qris).toEqual({ total: 27000, count: 1 });
  });

  it("rentang tanggal terbalik ditolak", async () => {
    await expect(getPaymentHistory(db, { from: "2026-11-18", to: D })).rejects.toThrow("Tanggal awal");
  });
});
