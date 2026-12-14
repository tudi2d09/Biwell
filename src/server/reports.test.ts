import { beforeEach, describe, expect, it } from "vitest";
import { createTestDb } from "@/db/test-db";
import type { Db } from "@/db/client";
import { createIngredient } from "./ingredients";
import { cancelOrder, createOrder, markOrderDone, markOrderPaid, type CreateOrderInput } from "./orders";
import { getProduct, listProducts, recordProduction, setProductStock, updateProduct } from "./product";
import { getDailyReport, getPaymentHistory, getThirtyDayReport } from "./reports";

let db: Db;
/** Botol 60 ml. */
let kecilId: number;
/** Botol 100 ml. */
let productId: number;

function order(qty: number, method: "CASH" | "QRIS", serviceType: "PICKUP" | "DELIVERY" = "PICKUP"): CreateOrderInput {
  return {
    customerName: "Budi",
    customerPhone: "081234567890",
    deliveryAddress: serviceType === "DELIVERY" ? "Jl. Raya Ubud 1" : null,
    serviceType,
    paymentMethod: method,
    source: "KASIR",
    items: [{ menuId: productId, quantity: qty }],
  };
}

async function paidOrder(qty: number, method: "CASH" | "QRIS", paidAt: Date, serviceType: "PICKUP" | "DELIVERY" = "PICKUP") {
  const { id } = await createOrder(db, order(qty, method, serviceType), paidAt);
  await markOrderPaid(db, id, {}, paidAt);
  return id;
}

beforeEach(async () => {
  db = await createTestDb();
  // HPP Rp5.000 per botol: 100 pcs × Rp50 ÷ 1 botol per batch.
  const bahan = await createIngredient(db, { name: "Bahan", unit: "pcs", stock: 1_000_000, purchasePrice: 50, purchaseQty: 1, lowStockThreshold: 0 });
  [kecilId, productId] = (await listProducts(db)).map((p) => p.id);
  await updateProduct(db, productId, {
    name: "Ginger Shot",
    imageId: null,
    active: true,
    price: 15000,
    batchYield: 1,
    lowStockThreshold: 0,
    composition: [{ ingredientId: bahan.id, quantity: 100 }],
  });
  await setProductStock(db, productId, 1000);
});

const D = "2026-11-17";
const NOON = new Date("2026-11-17T12:00:00+08:00");

describe("laporan harian", () => {
  it("botol, pendapatan, HPP, laba, Cash/QRIS: hanya pesanan lunas/selesai", async () => {
    await paidOrder(1, "CASH", NOON);
    const done = await paidOrder(2, "CASH", NOON);
    await markOrderDone(db, done);
    await paidOrder(1, "QRIS", NOON, "DELIVERY");
    await createOrder(db, order(5, "CASH"), NOON); // belum bayar
    const batal = await createOrder(db, order(5, "CASH"), NOON);
    await cancelOrder(db, batal.id);

    const r = await getDailyReport(db, D);
    expect(r.orders).toBe(3);
    expect(r.sales).toEqual({ bottles: 4, revenue: 60000, cost: 20000, profit: 40000 });
    expect(r.payments).toEqual({ cash: { total: 45000, count: 2 }, qris: { total: 15000, count: 1 }, grandTotal: 60000 });
    expect(r.services).toEqual({ PICKUP: { orders: 2, bottles: 3 }, DELIVERY: { orders: 1, bottles: 1 } });
  });

  it("penjualan dirinci per ukuran", async () => {
    await updateProduct(db, kecilId, { name: "Ginger Shot", imageId: null, active: true, price: 10000, batchYield: 1, lowStockThreshold: 0, composition: [] });
    const { id } = await createOrder(db, { ...order(2, "CASH"), items: [{ menuId: productId, quantity: 2 }, { menuId: kecilId, quantity: 3 }] }, NOON);
    await markOrderPaid(db, id, {}, NOON);
    const r = await getDailyReport(db, D);
    expect(r.sizes).toEqual([
      { menuId: kecilId, sizeMl: 60, bottles: 3, revenue: 30000, cost: 0, profit: 30000 },
      { menuId: productId, sizeMl: 100, bottles: 2, revenue: 30000, cost: 10000, profit: 20000 },
    ]);
    expect(r.sales).toMatchObject({ bottles: 5, revenue: 60000 });
  });

  it("laba memakai HPP saat dipesan, bukan HPP sekarang", async () => {
    await paidOrder(1, "CASH", NOON);
    const p = await getProduct(db, productId);
    await updateProduct(db, productId, { ...p, composition: p.cost.lines.map((l) => ({ ingredientId: l.ingredientId, quantity: l.quantity * 2 })) });
    expect((await getDailyReport(db, D)).sales.cost).toBe(5000);
  });

  it("dibayar 23.30 WITA masuk hari itu, 00.10 WITA masuk hari berikutnya", async () => {
    await paidOrder(1, "CASH", new Date("2026-11-17T23:30:00+08:00"));
    await paidOrder(2, "QRIS", new Date("2026-11-18T00:10:00+08:00"));
    expect((await getDailyReport(db, "2026-11-17")).sales.bottles).toBe(1);
    expect((await getDailyReport(db, "2026-11-18")).sales.bottles).toBe(2);
  });

  it("produksi hari itu ikut tercatat", async () => {
    await recordProduction(db, productId, 2, NOON);
    expect((await getDailyReport(db, D)).produced).toEqual({ bottles: 2, cost: 10000 });
  });
});

describe("laporan 30 hari", () => {
  it("rentang 30 hari inklusif dengan satu baris per hari", async () => {
    await paidOrder(5, "CASH", new Date("2026-10-19T12:00:00+08:00")); // endDate-29: masuk
    await paidOrder(9, "CASH", new Date("2026-10-18T12:00:00+08:00")); // endDate-30: tidak masuk
    await paidOrder(2, "QRIS", NOON);
    const r = await getThirtyDayReport(db, D);
    expect(r.startDate).toBe("2026-10-19");
    expect(r.days).toHaveLength(30);
    expect(r.days[0]).toMatchObject({ date: "2026-10-19", bottles: 5, revenue: 75000, profit: 50000 });
    expect(r.days[29]).toMatchObject({ date: D, bottles: 2 });
    expect(r.days[10]).toMatchObject({ bottles: 0, revenue: 0 });
    expect(r.sales.bottles).toBe(7);
    expect(r.payments.cash.total).toBe(75000);
    expect(r.payments.qris.total).toBe(30000);
  });

  it("database kosong → semua nol", async () => {
    const r = await getThirtyDayReport(await createTestDb(), D);
    expect(r.sales).toEqual({ bottles: 0, revenue: 0, cost: 0, profit: 0 });
    expect(r.days.every((d) => d.bottles === 0)).toBe(true);
  });
});

describe("riwayat pembayaran", () => {
  it("filter metode tidak mengubah ringkasan Cash/QRIS", async () => {
    await paidOrder(1, "CASH", NOON);
    await paidOrder(2, "CASH", NOON);
    await paidOrder(1, "QRIS", NOON);
    const h = await getPaymentHistory(db, { from: D, to: D, method: "QRIS" });
    expect(h.orders.map((o) => o.paymentMethod)).toEqual(["QRIS"]);
    expect(h.summary.cash).toEqual({ total: 45000, count: 2 });
    expect(h.summary.qris).toEqual({ total: 15000, count: 1 });
  });

  it("rentang tanggal terbalik ditolak", async () => {
    await expect(getPaymentHistory(db, { from: "2026-11-18", to: D })).rejects.toThrow("Tanggal awal");
  });
});
