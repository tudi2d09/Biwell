import { describe, expect, it } from "vitest";
import { calculateMenuPrice, isMenuAvailable, type CompositionLine } from "./pricing";

function line(p: Partial<CompositionLine> & Pick<CompositionLine, "quantity" | "pricePerUnit">): CompositionLine {
  return { ingredientId: 1, name: "Bahan", unit: "gram", marginPercent: 10, ...p };
}

describe("calculateMenuPrice", () => {
  it("contoh spec: Ayam 300 g + Nasi 500 g, margin 10% per bahan → Rp27.000", () => {
    const r = calculateMenuPrice([
      line({ ingredientId: 1, name: "Ayam", quantity: 300, pricePerUnit: 60 }),
      line({ ingredientId: 2, name: "Nasi", quantity: 500, pricePerUnit: 12 }),
    ]);
    expect(r.lines[0].cost).toBe(18000);
    expect(r.lines[0].withMargin).toBe(19800);
    expect(r.lines[1].withMargin).toBe(6600);
    expect(r.subtotal).toBe(26400);
    expect(r.price).toBe(27000);
  });

  it("pas ribuan tidak naik karena error floating point (1.1 × 10000)", () => {
    const r = calculateMenuPrice([line({ quantity: 1, pricePerUnit: 10000 })]);
    expect(r.price).toBe(11000);
  });

  it("margin dihitung per bahan dengan persentase masing-masing", () => {
    const r = calculateMenuPrice([
      line({ ingredientId: 1, quantity: 100, pricePerUnit: 10, marginPercent: 50 }),
      line({ ingredientId: 2, quantity: 1, pricePerUnit: 2000, marginPercent: 0 }),
    ]);
    expect(r.subtotal).toBe(3500);
    expect(r.price).toBe(4000);
  });

  it("komposisi kosong menghasilkan harga 0", () => {
    expect(calculateMenuPrice([]).price).toBe(0);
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
