import { beforeEach, describe, expect, it } from "vitest";
import { createTestDb } from "@/db/test-db";
import type { Db } from "@/db/client";
import { menuIngredients, menus } from "@/db/schema";
import { UserError } from "./errors";
import {
  adjustIngredientStock,
  createIngredient,
  deleteIngredient,
  listIngredients,
  listLowStock,
  restockIngredient,
  updateIngredient,
  type IngredientInput,
} from "./ingredients";

const ayam: IngredientInput = {
  name: "Ayam",
  unit: "gram",
  stock: 5000,
  purchasePrice: 60000,
  purchaseQty: 1000,
  lowStockThreshold: 2000,
};

let db: Db;
beforeEach(async () => {
  db = await createTestDb();
});

describe("bahan (stok)", () => {
  it("dibuat dan terbaca kembali dengan field yang sama", async () => {
    const created = await createIngredient(db, ayam);
    const [row] = await listIngredients(db);
    expect(row).toMatchObject({ ...ayam, id: created.id, isLow: false, pricePerUnit: 60 });
  });

  it("stok menipis saat stok sama dengan batas peringatan (inklusif)", async () => {
    const { id } = await createIngredient(db, ayam);
    await adjustIngredientStock(db, id, 2000);
    const [row] = await listIngredients(db);
    expect(row.isLow).toBe(true);
    expect((await listLowStock(db)).map((i) => i.name)).toEqual(["Ayam"]);
  });

  it("tambah stok menjumlahkan", async () => {
    const { id } = await createIngredient(db, { ...ayam, stock: 2000 });
    await restockIngredient(db, id, 1500);
    expect((await listIngredients(db))[0].stock).toBe(3500);
  });

  it("tambah stok 0 ditolak", async () => {
    const { id } = await createIngredient(db, ayam);
    await expect(restockIngredient(db, id, 0)).rejects.toThrow(UserError);
  });

  it("koreksi stok negatif ditolak", async () => {
    const { id } = await createIngredient(db, ayam);
    await expect(adjustIngredientStock(db, id, -1)).rejects.toThrow(UserError);
  });

  it.each([
    ["nama kosong", { name: "  " }],
    ["harga negatif", { purchasePrice: -1 }],
    ["isi beli 0", { purchaseQty: 0 }],
    ["batas peringatan negatif", { lowStockThreshold: -1 }],
    ["stok negatif", { stock: -1 }],
    ["satuan tidak dikenal", { unit: "ons" }],
  ])("validasi: %s ditolak", async (_label, patch) => {
    await expect(createIngredient(db, { ...ayam, ...patch } as IngredientInput)).rejects.toThrow(UserError);
  });

  it("nama duplikat (beda huruf besar/kecil) ditolak", async () => {
    await createIngredient(db, ayam);
    await expect(createIngredient(db, { ...ayam, name: "ayam" })).rejects.toThrow(UserError);
  });

  it("ubah bahan tidak mengubah stok", async () => {
    const { id } = await createIngredient(db, ayam);
    await updateIngredient(db, id, { name: "Ayam Fillet", unit: "gram", purchasePrice: 70000, purchaseQty: 1000, lowStockThreshold: 1000 });
    const [row] = await listIngredients(db);
    expect(row).toMatchObject({ name: "Ayam Fillet", pricePerUnit: 70, purchasePrice: 70000, stock: 5000 });
  });

  it("bahan yang masih dipakai menu tidak bisa dihapus", async () => {
    const { id } = await createIngredient(db, ayam);
    const [menu] = await db.insert(menus).values({ name: "Nasi Ayam", sizeMl: 100 }).returning();
    await db.insert(menuIngredients).values({ menuId: menu.id, ingredientId: id, quantity: 300 });
    await expect(deleteIngredient(db, id)).rejects.toThrow("Bahan masih dipakai di resep: Nasi Ayam");
  });

  it("bahan yang tidak dipakai bisa dihapus", async () => {
    const { id } = await createIngredient(db, ayam);
    await deleteIngredient(db, id);
    expect(await listIngredients(db)).toEqual([]);
  });
});

describe("ganti satuan", () => {
  it("satuan bahan yang dipakai menu tidak bisa diganti", async () => {
    const { id } = await createIngredient(db, ayam);
    const [menu] = await db.insert(menus).values({ name: "Nasi Ayam", sizeMl: 100 }).returning();
    await db.insert(menuIngredients).values({ menuId: menu.id, ingredientId: id, quantity: 300 });
    await expect(
      updateIngredient(db, id, { name: "Ayam", unit: "kg", purchasePrice: 60, purchaseQty: 1, lowStockThreshold: 2000 }),
    ).rejects.toThrow("Satuan tidak bisa diganti");
  });

  it("satuan bahan yang belum dipakai boleh diganti", async () => {
    const { id } = await createIngredient(db, ayam);
    await updateIngredient(db, id, { name: "Ayam", unit: "kg", purchasePrice: 60000, purchaseQty: 1, lowStockThreshold: 2 });
    expect((await listIngredients(db))[0].unit).toBe("kg");
  });
});
