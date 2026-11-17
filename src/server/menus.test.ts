import { beforeEach, describe, expect, it } from "vitest";
import { createTestDb } from "@/db/test-db";
import type { Db } from "@/db/client";
import { UserError } from "./errors";
import { adjustIngredientStock, createIngredient, updateIngredient } from "./ingredients";
import {
  createMenu,
  getMenuForAdmin,
  getMenusForOrder,
  listMenusForAdmin,
  listMenusForPublic,
  updateMenu,
  type MenuInput,
} from "./menus";

let db: Db;
let ayamId: number;
let nasiId: number;
let base: MenuInput;

beforeEach(async () => {
  db = await createTestDb();
  ayamId = (await createIngredient(db, { name: "Ayam", unit: "gram", stock: 5000, pricePerUnit: 60, marginPercent: 10, lowStockThreshold: 1000 })).id;
  nasiId = (await createIngredient(db, { name: "Nasi", unit: "gram", stock: 10000, pricePerUnit: 12, marginPercent: 10, lowStockThreshold: 1000 })).id;
  base = {
    name: "Nasi Ayam",
    category: "Makanan",
    imageId: null,
    active: true,
    composition: [
      { ingredientId: ayamId, quantity: 300 },
      { ingredientId: nasiId, quantity: 500 },
    ],
  };
});

describe("menu", () => {
  it("harga publik dihitung dari bahan: Rp27.000", async () => {
    await createMenu(db, base);
    const [m] = await listMenusForPublic(db);
    expect(m.price).toBe(27000);
    expect(m.available).toBe(true);
  });

  it("perubahan harga bahan langsung mengubah harga menu", async () => {
    await createMenu(db, base);
    await updateIngredient(db, ayamId, { name: "Ayam", unit: "gram", pricePerUnit: 70, marginPercent: 10, lowStockThreshold: 1000 });
    expect((await listMenusForPublic(db))[0].price).toBe(30000);
  });

  it("perubahan margin bahan langsung mengubah harga menu", async () => {
    await createMenu(db, base);
    await updateIngredient(db, nasiId, { name: "Nasi", unit: "gram", pricePerUnit: 12, marginPercent: 20, lowStockThreshold: 1000 });
    // 19.800 + 7.200 = 27.000
    expect((await listMenusForPublic(db))[0].price).toBe(27000);
    await updateIngredient(db, nasiId, { name: "Nasi", unit: "gram", pricePerUnit: 12, marginPercent: 30, lowStockThreshold: 1000 });
    // 19.800 + 7.800 = 27.600 → 28.000
    expect((await listMenusForPublic(db))[0].price).toBe(28000);
  });

  it("menu habis bila stok bahan kurang dari satu porsi", async () => {
    const id = await createMenu(db, base);
    await adjustIngredientStock(db, ayamId, 299);
    expect((await listMenusForPublic(db))[0].available).toBe(false);
    expect((await getMenuForAdmin(db, id)).available).toBe(false);
  });

  it("menu nonaktif tidak tampil untuk pembeli tetapi tampil untuk warung", async () => {
    await createMenu(db, { ...base, active: false });
    expect(await listMenusForPublic(db)).toEqual([]);
    expect(await listMenusForAdmin(db)).toHaveLength(1);
  });

  it("data publik hanya berisi field yang aman", async () => {
    await createMenu(db, base);
    const [m] = await listMenusForPublic(db);
    expect(Object.keys(m).sort()).toEqual(["available", "category", "id", "imageUrl", "name", "price"]);
  });

  it("admin melihat rincian harga per bahan", async () => {
    const id = await createMenu(db, base);
    const m = await getMenuForAdmin(db, id);
    expect(m.breakdown.subtotal).toBe(26400);
    expect(m.breakdown.lines.map((l) => [l.name, l.withMargin])).toEqual([
      ["Ayam", 19800],
      ["Nasi", 6600],
    ]);
  });

  it.each([
    ["nama kosong", { name: " " }],
    ["komposisi kosong", { composition: [] }],
    ["takaran 0", { composition: [{ ingredientId: 0, quantity: 0 }] }],
    ["bahan tidak ada", { composition: [{ ingredientId: 9999, quantity: 1 }] }],
  ])("validasi: %s ditolak", async (_label, patch) => {
    const input = { ...base, ...patch } as MenuInput;
    if (_label === "takaran 0") input.composition = [{ ingredientId: ayamId, quantity: 0 }];
    await expect(createMenu(db, input)).rejects.toThrow(UserError);
  });

  it("pesan khusus untuk komposisi kosong", async () => {
    await expect(createMenu(db, { ...base, composition: [] })).rejects.toThrow("Menu harus punya minimal satu bahan");
  });

  it("bahan duplikat dalam komposisi ditolak", async () => {
    await expect(
      createMenu(db, { ...base, composition: [{ ingredientId: ayamId, quantity: 1 }, { ingredientId: ayamId, quantity: 2 }] }),
    ).rejects.toThrow(UserError);
  });

  it("ubah menu mengganti komposisi seluruhnya", async () => {
    const id = await createMenu(db, base);
    await updateMenu(db, id, { ...base, name: "Ayam Saja", composition: [{ ingredientId: ayamId, quantity: 100 }] });
    const m = await getMenuForAdmin(db, id);
    expect(m.name).toBe("Ayam Saja");
    expect(m.breakdown.lines.map((l) => l.name)).toEqual(["Ayam"]);
    expect(m.breakdown.price).toBe(7000); // 6.600 → 7.000
  });

  it("getMenusForOrder memberi harga, status aktif, dan ketersediaan", async () => {
    const id = await createMenu(db, base);
    const map = await getMenusForOrder(db, [id, 999]);
    expect(map.get(id)).toEqual({ name: "Nasi Ayam", price: 27000, available: true, active: true });
    expect(map.has(999)).toBe(false);
  });
});
