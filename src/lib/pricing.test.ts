import { describe, expect, it } from "vitest";
import { calculateCost, calculateProfit, suggestPrice, unitPriceFromPurchase } from "./pricing";

const lines = [
  { ingredientId: 1, name: "Jahe", unit: "gram" as const, quantity: 1000, pricePerUnit: 40 },
  { ingredientId: 2, name: "Madu", unit: "ml" as const, quantity: 300, pricePerUnit: 120 },
  { ingredientId: 3, name: "Botol", unit: "pcs" as const, quantity: 30, pricePerUnit: 1500 },
];

describe("calculateCost", () => {
  it("HPP per botol = (jumlah takaran × harga per satuan) ÷ botol per batch", () => {
    const c = calculateCost(lines, 30);
    expect(c.batchCost).toBe(121000); // 40.000 + 36.000 + 45.000
    expect(c.hpp).toBe(4033.33);
    expect(c.lines.map((l) => [l.cost, l.costPerBottle])).toEqual([
      [40000, 1333.33],
      [36000, 1200],
      [45000, 1500],
    ]);
  });

  it("botol per batch 0 atau kosong dianggap 1", () => {
    expect(calculateCost(lines, 0).hpp).toBe(121000);
    expect(calculateCost(lines, NaN).batchYield).toBe(1);
  });

  it("resep kosong → HPP 0", () => {
    expect(calculateCost([], 30)).toEqual({ lines: [], batchCost: 0, batchYield: 30, hpp: 0 });
  });
});

describe("calculateProfit", () => {
  it("laba = harga jual − HPP, margin = laba ÷ harga jual", () => {
    expect(calculateProfit(15000, 4033.33)).toEqual({ profit: 10966.67, marginPercent: 73.11 });
  });
  it("harga 0 → margin tidak ada", () => {
    expect(calculateProfit(0, 1000)).toEqual({ profit: -1000, marginPercent: null });
  });
});

describe("suggestPrice", () => {
  it("harga agar margin tercapai, dibulatkan ke atas ke Rp500", () => {
    expect(suggestPrice(4000, 60)).toBe(10000); // 4.000 ÷ 0,4 = 10.000 pas
    expect(suggestPrice(4033.33, 60)).toBe(10500); // 10.083 → 10.500
  });
  it("target tidak masuk akal → 0", () => {
    expect(suggestPrice(4000, 100)).toBe(0);
    expect(suggestPrice(4000, -5)).toBe(0);
    expect(suggestPrice(0, 50)).toBe(0);
  });
});

describe("unitPriceFromPurchase", () => {
  it("harga beli ÷ isi", () => {
    expect(unitPriceFromPurchase(45000, 1000)).toBe(45);
    expect(unitPriceFromPurchase(10000, 3)).toBe(3333.3333);
  });
  it("isi 0 → 0", () => expect(unitPriceFromPurchase(10000, 0)).toBe(0));
});
