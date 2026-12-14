import { beforeEach, describe, expect, it } from "vitest";
import { createTestDb } from "@/db/test-db";
import type { Db } from "@/db/client";
import { menuIngredients, menus } from "@/db/schema";
import { createIngredient, listIngredients, updateIngredient } from "./ingredients";
import {
  getProduct,
  listProducts,
  listPublicProducts,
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
let id: number;

const publicProduct = async () => (await listPublicProducts(db)).find((p) => p.id === id)!;

beforeEach(async () => {
  db = await createTestDb();
  id = (await listProducts(db))[1].id;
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
  it("tiga ukuran dibuat otomatis dari yang terkecil, belum bisa dipesan", async () => {
    const all = await listProducts(db);
    expect(all.map((p) => p.sizeMl)).toEqual([60, 100, 250]);
    expect(all.map((p) => p.name)).toEqual(["Biwell Ginger Shot 60 ml", "Biwell Ginger Shot 100 ml", "Biwell Ginger Shot 250 ml"]);
    expect(all.some((p) => p.isLow)).toBe(false);
    expect((await listPublicProducts(db)).some((p) => p.onSale || p.available)).toBe(false);
    expect((await listProducts(db)).map((p) => p.id)).toEqual(all.map((p) => p.id));
  });

  it("dibuka bersamaan: tiap ukuran tetap hanya satu", async () => {
    const fresh = await createTestDb();
    await Promise.all(Array.from({ length: 5 }, () => listProducts(fresh)));
    expect(await fresh.select().from(menus)).toHaveLength(3);
  });

  it("mengubah satu ukuran tidak mengubah ukuran lain", async () => {
    await updateProduct(db, id, base);
    await setProductStock(db, id, 5);
    await recordProduction(db, id, 1);
    const [kecil, sedang, besar] = await listProducts(db);
    expect(sedang).toMatchObject({ price: 15000, stock: 35 });
    for (const p of [kecil, besar]) {
      expect(p).toMatchObject({ price: 0, stock: 0 });
      expect(p.cost.lines).toEqual([]);
      expect(await listProductions(db, p.id)).toEqual([]);
    }
  });

  it("ukuran selalu tercantum di nama untuk pembeli", async () => {
    await updateProduct(db, id, { ...base, name: "Ginger Shot" });
    expect((await publicProduct()).name).toBe("Ginger Shot 100 ml");
    await updateProduct(db, id, { ...base, name: "Ginger Shot  100ml" });
    expect((await publicProduct()).name).toBe("Ginger Shot 100ml");
  });

  it("produk yang tidak ada ditolak", async () => {
    await expect(updateProduct(db, 999, base)).rejects.toThrow("tidak tersedia");
  });

  it("HPP per botol = biaya batch ÷ botol per batch, laba dan margin dari harga jual", async () => {
    await updateProduct(db, id, base);
    const p = await getProduct(db, id);
    expect(p.cost.batchCost).toBe(85000);
    expect(p.cost.hpp).toBe(2833.33);
    expect(p.profit.profit).toBe(12166.67);
    expect(p.profit.marginPercent).toBe(81.11);
  });

  it("harga bahan berubah → HPP ikut berubah, harga jual tetap", async () => {
    await updateProduct(db, id, base);
    await updateIngredient(db, jahe, { name: "Jahe", unit: "gram", purchasePrice: 70000, purchaseQty: 1000, lowStockThreshold: 500 });
    const p = await getProduct(db, id);
    expect(p.cost.hpp).toBe(3833.33);
    expect(p.price).toBe(15000);
  });

  it("resep boleh kosong; mengubah resep mengganti seluruh komposisi", async () => {
    await updateProduct(db, id, base);
    await updateProduct(db, id, { ...base, composition: [{ ingredientId: jahe, quantity: 500 }] });
    expect(await db.select().from(menuIngredients)).toHaveLength(1);
    await updateProduct(db, id, { ...base, composition: [] });
    expect((await getProduct(db, id)).cost.lines).toEqual([]);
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
    await expect(updateProduct(db, id, { ...base, ...patch } as ProductInput)).rejects.toThrow();
  });

  it("publik: tersedia hanya bila aktif, ada harga, dan ada stok", async () => {
    await updateProduct(db, id, base);
    expect((await publicProduct()).available).toBe(false);
    await setProductStock(db, id, 5);
    expect(await publicProduct()).toMatchObject({ available: true, stock: 5, price: 15000 });
    await updateProduct(db, id, { ...base, active: false });
    expect((await publicProduct()).available).toBe(false);
  });
});

describe("produksi", () => {
  beforeEach(async () => {
    await updateProduct(db, id, base);
  });

  it("menambah stok botol dan mengurangi stok bahan", async () => {
    const res = await recordProduction(db, id, 2, new Date("2026-11-17T12:00:00+08:00"));
    expect(res).toEqual({ bottles: 60, warnings: [] });
    expect((await getProduct(db, id)).stock).toBe(60);
    const stock = Object.fromEntries((await listIngredients(db)).map((i) => [i.name, i.stock]));
    expect(stock).toEqual({ Botol: 40, Jahe: 1000 });
    const [log] = await listProductions(db, id);
    expect(log).toMatchObject({ businessDate: "2026-11-17", batches: 2, bottles: 60, cost: 170000 });
  });

  it("setengah batch dibulatkan ke botol terdekat", async () => {
    expect((await recordProduction(db, id, 0.5)).bottles).toBe(15);
  });

  it("bahan kurang: tetap dicatat, ada peringatan stok minus", async () => {
    const res = await recordProduction(db, id, 4);
    expect(res.warnings).toEqual(["Stok Botol menjadi minus (-20 pcs)", "Stok Jahe menjadi minus (-1.000 gram)"]);
  });

  it("tanpa resep atau jumlah batch 0 ditolak", async () => {
    await expect(recordProduction(db, id, 0)).rejects.toThrow("Jumlah batch");
    await updateProduct(db, id, { ...base, composition: [] });
    await expect(recordProduction(db, id, 1)).rejects.toThrow("Isi dulu resep");
  });

  it("koreksi stok botol", async () => {
    await setProductStock(db, id, 7);
    expect((await getProduct(db, id)).stock).toBe(7);
    await expect(setProductStock(db, id, -1)).rejects.toThrow();
  });
});
