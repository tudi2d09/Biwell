import { describe, expect, it } from "vitest";
import { dailySeries, summarizePayments, summarizeSales, summarizeServices } from "./report";

describe("summarizePayments", () => {
  it("memisahkan Cash dan QRIS", () => {
    const s = summarizePayments([
      { paymentMethod: "CASH", total: 15000 },
      { paymentMethod: "CASH", total: 30000 },
      { paymentMethod: "QRIS", total: 15000 },
    ]);
    expect(s).toEqual({ cash: { total: 45000, count: 2 }, qris: { total: 15000, count: 1 }, grandTotal: 60000 });
  });

  it("kosong → semua nol", () => {
    expect(summarizePayments([])).toEqual({ cash: { total: 0, count: 0 }, qris: { total: 0, count: 0 }, grandTotal: 0 });
  });
});

describe("summarizeSales", () => {
  it("botol, pendapatan, HPP dibulatkan, laba", () => {
    expect(
      summarizeSales([
        { quantity: 2, unitPrice: 15000, unitCost: 4033.33 },
        { quantity: 1, unitPrice: 14000, unitCost: 4000 },
      ]),
    ).toEqual({ bottles: 3, revenue: 44000, cost: 12067, profit: 31933 });
  });
});

describe("summarizeServices", () => {
  it("menghitung pesanan dan botol per cara terima", () => {
    const s = summarizeServices(
      [
        { id: 1, serviceType: "PICKUP" },
        { id: 2, serviceType: "DELIVERY" },
      ],
      [
        { orderId: 1, quantity: 3 },
        { orderId: 2, quantity: 7 },
      ],
    );
    expect(s).toEqual({ PICKUP: { orders: 1, bottles: 3 }, DELIVERY: { orders: 1, bottles: 7 } });
  });
});

describe("dailySeries", () => {
  it("satu baris per tanggal, hari kosong bernilai 0", () => {
    const rows = dailySeries(
      ["2026-11-16", "2026-11-17"],
      [{ id: 1, paidDate: "2026-11-17" }],
      [{ orderId: 1, quantity: 2, unitPrice: 15000, unitCost: 5000 }],
    );
    expect(rows).toEqual([
      { date: "2026-11-16", orders: 0, bottles: 0, revenue: 0, cost: 0, profit: 0 },
      { date: "2026-11-17", orders: 1, bottles: 2, revenue: 30000, cost: 10000, profit: 20000 },
    ]);
  });
});
