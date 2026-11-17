import { describe, expect, it } from "vitest";
import { rankMenus, summarizePayments } from "./report";

describe("summarizePayments", () => {
  it("memisahkan Cash dan QRIS", () => {
    const s = summarizePayments([
      { paymentMethod: "CASH", total: 27000 },
      { paymentMethod: "CASH", total: 54000 },
      { paymentMethod: "QRIS", total: 27000 },
    ]);
    expect(s).toEqual({ cash: { total: 81000, count: 2 }, qris: { total: 27000, count: 1 }, grandTotal: 108000 });
  });

  it("kosong → semua nol", () => {
    expect(summarizePayments([])).toEqual({ cash: { total: 0, count: 0 }, qris: { total: 0, count: 0 }, grandTotal: 0 });
  });
});

describe("rankMenus", () => {
  const items = [
    { menuId: 1, menuName: "Nasi Ayam", quantity: 2, unitPrice: 27000 },
    { menuId: 2, menuName: "Es Teh", quantity: 3, unitPrice: 5000 },
    { menuId: 1, menuName: "Nasi Ayam", quantity: 1, unitPrice: 27000 },
  ];

  it("urut porsi terbanyak, lalu pendapatan, lalu nama", () => {
    expect(rankMenus(items, [])).toEqual([
      { menuId: 1, name: "Nasi Ayam", quantity: 3, revenue: 81000 },
      { menuId: 2, name: "Es Teh", quantity: 3, revenue: 15000 },
    ]);
  });

  it("menu aktif tanpa penjualan ikut dengan jumlah 0", () => {
    const r = rankMenus(items, [{ id: 3, name: "Tempe" }, { id: 1, name: "Nasi Ayam" }]);
    expect(r.at(-1)).toEqual({ menuId: 3, name: "Tempe", quantity: 0, revenue: 0 });
    expect(r).toHaveLength(3);
  });
});
