import { beforeEach, describe, expect, it } from "vitest";
import { createTestDb } from "@/db/test-db";
import type { Db } from "@/db/client";
import { menuIngredients } from "@/db/schema";
import { createIngredient, listIngredients, updateIngredient } from "./ingredients";
import {
  DEFAULT_PRODUCT_NAME,
  getProduct,
  getPublicProduct,
  listProductions,
  recordProduction,
  setProductStock,
  updateProduct,
  type ProductInput,
} from "./product";

let db: Db;
let jahe: number;
let botol: number;
let base: ProductInput;

beforeEach(async () => {
  db = await createTestDb();
  jahe = (await createIngredient(db, { name: "Jahe", unit: "gram", stock: 3000, purchasePrice: 40000, purchaseQty: 1000, lowStockThreshold: 500 })).id;
  botol = (await createIngredient(db, { name: "Botol", unit: "pcs", stock: 100, purchasePrice: 150000, purchaseQty: 100, lowStockThreshold: 20 })).id;
  base = {
    name: "Ginger Shot",
    description: "Jahe dan lemon",
    imageId: null,
    active: true,
    price: 15000,
    batchYield: 30,
    lowStockThreshold: 10,
    // Batch: 1000 g jahe (Rp40.000) + 30 botol (Rp45.000) = Rp85.000 ÷ 30 = Rp2.833,33 per botol.
    composition: [
      { ingredientId: jahe, quantity: 1000 },
      { ingredientId: botol, quantity: 30 },
    ],
  };
});

describe("produk", () => {
  it("dibuat otomatis saat pertama dibuka, belum bisa dipesan", async () => {
    const p = await getProduct(db);
    expect(p.name).toBe(DEFAULT_PRODUCT_NAME);
    expect(p.cost.hpp).toBe(0);
    expect((await getPublicProduct(db)).available).toBe(false);
    expect((await getProduct(db)).id).toBe(p.id);
  });

  it("HPP per botol = biaya batch ÷ botol per batch, laba dan margin dari harga jual", async () => {
    await updateProduct(db, base);
    const p = await getProduct(db);
    expect(p.cost.batchCost).toBe(85000);
    expect(p.cost.hpp).toBe(2833.33);
    expect(p.profit.profit).toBe(12166.67);
    expect(p.profit.marginPercent).toBe(81.11);
  });

  it("harga bahan berubah → HPP ikut berubah, harga jual tetap", async () => {
    await updateProduct(db, base);
    await updateIngredient(db, jahe, { name: "Jahe", unit: "gram", purchasePrice: 70000, purchaseQty: 1000, lowStockThreshold: 500 });
    const p = await getProduct(db);
    expect(p.cost.hpp).toBe(3833.33);
    expect(p.price).toBe(15000);
  });

  it("resep boleh kosong; mengubah resep mengganti seluruh komposisi", async () => {
    await updateProduct(db, base);
    await updateProduct(db, { ...base, composition: [{ ingredientId: jahe, quantity: 500 }] });
    expect(await db.select().from(menuIngredients)).toHaveLength(1);
    await updateProduct(db, { ...base, composition: [] });
    expect((await getProduct(db)).cost.lines).toEqual([]);
  });

  it.each([
    ["nama kosong", { name: " " }],
    ["harga pecahan", { price: 1500.5 }],
    ["harga negatif", { price: -1 }],
    ["botol per batch 0", { batchYield: 0 }],
    ["takaran 0", { composition: [{ ingredientId: 1, quantity: 0 }] }],
    ["bahan dobel", { composition: [{ ingredientId: 1, quantity: 1 }, { ingredientId: 1, quantity: 2 }] }],
    ["bahan tidak ada", { composition: [{ ingredientId: 999, quantity: 1 }] }],
  ])("ditolak: %s", async (_label, patch) => {
    await expect(updateProduct(db, { ...base, ...patch } as ProductInput)).rejects.toThrow();
  });

  it("publik: tersedia hanya bila aktif, ada harga, dan ada stok", async () => {
    await updateProduct(db, base);
    expect((await getPublicProduct(db)).available).toBe(false);
    await setProductStock(db, 5);
    expect(await getPublicProduct(db)).toMatchObject({ available: true, stock: 5, price: 15000 });
    await updateProduct(db, { ...base, active: false });
    expect((await getPublicProduct(db)).available).toBe(false);
  });
});

describe("produksi", () => {
  beforeEach(async () => {
    await updateProduct(db, base);
  });

  it("menambah stok botol dan mengurangi stok bahan", async () => {
    const res = await recordProduction(db, 2, new Date("2026-11-17T12:00:00+08:00"));
    expect(res).toEqual({ bottles: 60, warnings: [] });
    expect((await getProduct(db)).stock).toBe(60);
    const stock = Object.fromEntries((await listIngredients(db)).map((i) => [i.name, i.stock]));
    expect(stock).toEqual({ Botol: 40, Jahe: 1000 });
    const [log] = await listProductions(db);
    expect(log).toMatchObject({ businessDate: "2026-11-17", batches: 2, bottles: 60, cost: 170000 });
  });

  it("setengah batch dibulatkan ke botol terdekat", async () => {
    expect((await recordProduction(db, 0.5)).bottles).toBe(15);
  });

  it("bahan kurang: tetap dicatat, ada peringatan stok minus", async () => {
    const res = await recordProduction(db, 4);
    expect(res.warnings).toEqual(["Stok Botol menjadi minus (-20 pcs)", "Stok Jahe menjadi minus (-1.000 gram)"]);
  });

  it("tanpa resep atau jumlah batch 0 ditolak", async () => {
    await expect(recordProduction(db, 0)).rejects.toThrow("Jumlah batch");
    await updateProduct(db, { ...base, composition: [] });
    await expect(recordProduction(db, 1)).rejects.toThrow("Isi dulu resep");
  });

  it("koreksi stok botol", async () => {
    await setProductStock(db, 7);
    expect((await getProduct(db)).stock).toBe(7);
    await expect(setProductStock(db, -1)).rejects.toThrow();
  });
});
