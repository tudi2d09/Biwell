import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import path from "node:path";
import { bottleImage, defaultPhoto, expandBottles, nameWithSize, sampleBottles, SIZES, sizeSummary } from "./sizes";

describe("ukuran botol", () => {
  it.each([
    ["Ginger Shot", 100, "Ginger Shot 100 ml"],
    ["Ginger Shot  100ml", 100, "Ginger Shot 100ml"],
    ["Ginger Shot 60 ML", 60, "Ginger Shot 60 ML"],
    ["Ginger Shot 160 ml", 60, "Ginger Shot 160 ml 60 ml"],
  ])("%s (%i) → %s", (name, ml, expected) => {
    expect(nameWithSize(name, ml)).toBe(expected);
  });

  it("semua gambar botol dan foto bawaan ada di public/", () => {
    const files = [...SIZES.flatMap((ml) => [bottleImage(ml, true), bottleImage(ml, false), defaultPhoto(ml)]), bottleImage(null, true)];
    for (const f of files) expect(existsSync(path.resolve(__dirname, `../../public${f}`)), f).toBe(true);
  });

  it("botol diurai satu per satu dari ukuran terkecil", () => {
    expect(expandBottles([{ sizeMl: 250, quantity: 1 }, { sizeMl: 60, quantity: 2 }])).toEqual([60, 60, 250]);
  });

  it("gambar yang terbatas tetap memuat ukuran terkecil dan terbesar", () => {
    const shown = sampleBottles(expandBottles([{ sizeMl: 60, quantity: 98 }, { sizeMl: 250, quantity: 1 }]), 12);
    expect(shown).toHaveLength(12);
    expect(shown.at(-1)).toBe(250);
  });

  it("ringkasan memakai ukuran, atau nama bila ukurannya tidak diketahui", () => {
    expect(sizeSummary([{ menuName: "A", sizeMl: 60, quantity: 2 }, { menuName: "Lama", sizeMl: null, quantity: 1 }])).toBe("2 × 60 ml, 1 × Lama");
  });
});
