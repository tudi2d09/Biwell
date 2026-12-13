import { describe, expect, it } from "vitest";
import { MAX_ON_SHELF, SHELF_WIDTH, shelfLayout } from "./shelf";

describe("shelfLayout", () => {
  it("menggambar satu botol per botol yang dipesan, paling banyak 12", () => {
    for (let n = 1; n <= MAX_ON_SHELF; n++) expect(shelfLayout(n).slots).toHaveLength(n);
    expect(shelfLayout(99).slots).toHaveLength(MAX_ON_SHELF);
  });

  it("selalu muat di lebar dan tinggi rak", () => {
    for (let n = 1; n <= MAX_ON_SHELF; n++) {
      const { slots, width } = shelfLayout(n);
      expect(width).toBeLessThanOrEqual(SHELF_WIDTH + 0.01);
      // Gambar botol setinggi 92% rak pada skala 1.
      for (const s of slots) expect(s.y + s.scale * 92).toBeLessThanOrEqual(100);
    }
  });

  it("botol di baris belakang berada di sela baris di depannya, bukan tepat di belakangnya", () => {
    for (let n = 4; n <= MAX_ON_SHELF; n++) {
      const { slots } = shelfLayout(n);
      for (const b of slots.filter((s) => s.row > 0)) {
        const ahead = slots.filter((s) => s.row === b.row - 1);
        expect(Math.min(...ahead.map((s) => Math.abs(s.x - b.x)))).toBeGreaterThan(4);
      }
    }
  });

  it("angka yang tidak masuk akal dianggap satu botol", () => {
    expect(shelfLayout(0).slots).toHaveLength(1);
    expect(shelfLayout(Number.NaN).slots).toHaveLength(1);
  });
});
