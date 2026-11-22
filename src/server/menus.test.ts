import { beforeEach, describe, expect, it } from "vitest";
import { createTestDb } from "@/db/test-db";
import type { Db } from "@/db/client";
import { UserError } from "./errors";
import { adjustIngredientStock, createIngredient, updateIngredient } from "./ingredients";
import { menuIngredients } from "@/db/schema";
import { getImage, saveImage } from "./images";
import { createOrder, getOrderForAdmin } from "./orders";
import {
  createMenu,
  deleteMenu,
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
  ayamId = (await createIngredient(db, { name: "Ayam", unit: "gram", stock: 5000, pricePerUnit: 60, lowStockThreshold: 1000 })).id;
  nasiId = (await createIngredient(db, { name: "Nasi", unit: "gram", stock: 10000, pricePerUnit: 12, lowStockThreshold: 1000 })).id;
  base = {
    name: "Nasi Ayam",
    category: "Makanan",
    imageId: null,
    active: true,
    marginPercent: 10,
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
    await updateIngredient(db, ayamId, { name: "Ayam", unit: "gram", pricePerUnit: 70, lowStockThreshold: 1000 });
    // HPP 300×70 + 500×12 = 27.000; +10% = 29.700 → 30.000
    expect((await listMenusForPublic(db))[0].price).toBe(30000);
  });

  it("margin diatur per menu dan dihitung dari HPP", async () => {
    const id = await createMenu(db, { ...base, marginPercent: 33 });
    // HPP 24.000; +33% = 31.920 → 32.000
    expect((await listMenusForPublic(db))[0].price).toBe(32000);
    await updateMenu(db, id, { ...base, marginPercent: 0 });
    expect((await listMenusForPublic(db))[0].price).toBe(24000);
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
    expect(Object.keys(m).sort()).toEqual(["available", "category", "description", "id", "imageUrl", "name", "price"]);
  });

  it("admin melihat rincian harga per bahan", async () => {
    const id = await createMenu(db, base);
    const m = await getMenuForAdmin(db, id);
    expect(m.breakdown.lines.map((l) => [l.name, l.cost])).toEqual([
      ["Ayam", 18000],
      ["Nasi", 6000],
    ]);
    expect(m.breakdown.hpp).toBe(24000);
    expect(m.breakdown.marginPercent).toBe(10);
    expect(m.breakdown.marginAmount).toBe(2400);
    expect(m.breakdown.price).toBe(27000);
  });

  it.each([
    ["nama kosong", { name: " " }],
    ["komposisi kosong", { composition: [] }],
    ["takaran 0", { composition: [{ ingredientId: 0, quantity: 0 }] }],
    ["bahan tidak ada", { composition: [{ ingredientId: 9999, quantity: 1 }] }],
    ["margin negatif", { marginPercent: -1 }],
    ["margin bukan angka", { marginPercent: Number.NaN }],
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
    expect(m.breakdown.price).toBe(7000); // HPP 6.000 + 10% = 6.600 → 7.000
  });

  it("getMenusForOrder memberi harga, status aktif, dan ketersediaan", async () => {
    const id = await createMenu(db, base);
    const map = await getMenusForOrder(db, [id, 999]);
    expect(map.get(id)).toEqual({ name: "Nasi Ayam", price: 27000, available: true, active: true });
    expect(map.has(999)).toBe(false);
  });
});

describe("deskripsi menu", () => {
  it("deskripsi tersimpan (dirapikan) dan tampil untuk warung dan pembeli", async () => {
    const id = await createMenu(db, { ...base, description: "  Ayam bakar bumbu bali  " });
    expect((await getMenuForAdmin(db, id)).description).toBe("Ayam bakar bumbu bali");
    expect((await listMenusForPublic(db))[0].description).toBe("Ayam bakar bumbu bali");
  });

  it("deskripsi boleh kosong", async () => {
    const id = await createMenu(db, { ...base, description: "   " });
    expect((await getMenuForAdmin(db, id)).description).toBeNull();
    const id2 = await createMenu(db, { ...base, name: "Tanpa deskripsi" });
    expect((await getMenuForAdmin(db, id2)).description).toBeNull();
  });

  it("deskripsi bisa diubah", async () => {
    const id = await createMenu(db, { ...base, description: "Lama" });
    await updateMenu(db, id, { ...base, description: "Baru" });
    expect((await getMenuForAdmin(db, id)).description).toBe("Baru");
  });

  it("deskripsi lebih dari 200 karakter ditolak", async () => {
    await expect(createMenu(db, { ...base, description: "a".repeat(201) })).rejects.toThrow("Deskripsi maksimal 200 karakter");
  });
});

describe("hapus menu", () => {
  it("menu terhapus dari daftar warung dan pembeli, komposisinya ikut terhapus", async () => {
    const id = await createMenu(db, base);
    await deleteMenu(db, id);
    expect(await listMenusForAdmin(db)).toEqual([]);
    expect(await listMenusForPublic(db)).toEqual([]);
    expect(await db.select().from(menuIngredients)).toEqual([]);
  });

  it("riwayat pesanan tetap menyimpan nama menu yang dihapus", async () => {
    const id = await createMenu(db, base);
    const order = await createOrder(db, { customerName: "Budi", serviceType: "DINE_IN", paymentMethod: "CASH", source: "PEMBELI", items: [{ menuId: id, quantity: 1 }] });
    await deleteMenu(db, id);
    const o = await getOrderForAdmin(db, order.id);
    expect(o.items[0].menuName).toBe("Nasi Ayam");
  });

  it("foto menu ikut terhapus bila tidak dipakai di tempat lain", async () => {
    const imageId = await saveImage(db, { mime: "image/png", data: new Uint8Array([1]) });
    const id = await createMenu(db, { ...base, imageId });
    await deleteMenu(db, id);
    expect(await getImage(db, imageId)).toBeNull();
  });

  it("foto yang juga dipakai menu lain tidak ikut terhapus", async () => {
    const imageId = await saveImage(db, { mime: "image/png", data: new Uint8Array([1]) });
    const id = await createMenu(db, { ...base, imageId });
    await createMenu(db, { ...base, name: "Lain", imageId });
    await deleteMenu(db, id);
    expect(await getImage(db, imageId)).not.toBeNull();
  });

  it("menu yang tidak ada ditolak", async () => {
    await expect(deleteMenu(db, 9999)).rejects.toThrow("Menu tidak ditemukan");
  });
});
