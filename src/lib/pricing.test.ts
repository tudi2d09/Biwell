import { describe, expect, it } from "vitest";
import { calculateMenuPrice, isMenuAvailable, type CompositionLine } from "./pricing";

function line(p: Partial<CompositionLine> & Pick<CompositionLine, "quantity" | "pricePerUnit">): CompositionLine {
  return { ingredientId: 1, name: "Bahan", unit: "gram", ...p };
}

describe("calculateMenuPrice", () => {
  it("HPP = jumlah (takaran × harga per satuan) semua bahan", () => {
    const r = calculateMenuPrice(
      [
        line({ ingredientId: 1, name: "Ayam", quantity: 300, pricePerUnit: 60 }),
        line({ ingredientId: 2, name: "Nasi", quantity: 500, pricePerUnit: 12 }),
      ],
      10,
    );
    expect(r.lines.map((l) => l.cost)).toEqual([18000, 6000]);
    expect(r.hpp).toBe(24000);
  });

  it("margin menu dihitung dari HPP lalu dibulatkan ke atas ke Rp1.000", () => {
    const r = calculateMenuPrice(
      [
        line({ ingredientId: 1, name: "Ayam", quantity: 300, pricePerUnit: 60 }),
        line({ ingredientId: 2, name: "Nasi", quantity: 500, pricePerUnit: 12 }),
      ],
      10,
    );
    expect(r.marginPercent).toBe(10);
    expect(r.marginAmount).toBe(2400);
    expect(r.priceBeforeRounding).toBe(26400);
    expect(r.price).toBe(27000);
  });

  it("margin berbeda per menu: HPP Rp15.000 + 33% = Rp19.950 → Rp20.000", () => {
    const r = calculateMenuPrice([line({ quantity: 1, pricePerUnit: 15000 })], 33);
    expect(r.marginAmount).toBe(4950);
    expect(r.price).toBe(20000);
  });

  it("margin 0% memakai HPP apa adanya (tetap dibulatkan)", () => {
    expect(calculateMenuPrice([line({ quantity: 1, pricePerUnit: 15100 })], 0).price).toBe(16000);
  });

  it("pas ribuan tidak naik karena error floating point (10.000 + 10%)", () => {
    expect(calculateMenuPrice([line({ quantity: 1, pricePerUnit: 10000 })], 10).price).toBe(11000);
  });

  it("komposisi kosong menghasilkan HPP dan harga 0", () => {
    const r = calculateMenuPrice([], 10);
    expect(r.hpp).toBe(0);
    expect(r.price).toBe(0);
  });
});

describe("isMenuAvailable", () => {
  it("false untuk komposisi kosong", () => {
    expect(isMenuAvailable([])).toBe(false);
  });
  it("false bila stok kurang dari takaran satu porsi", () => {
    expect(isMenuAvailable([{ quantity: 300, stock: 299 }])).toBe(false);
  });
  it("true bila stok tepat sama dengan takaran", () => {
    expect(isMenuAvailable([{ quantity: 300, stock: 300 }])).toBe(true);
  });
});
