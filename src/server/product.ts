import { and, asc, desc, eq, inArray, lt, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { ingredients, menuIngredients, menus, productions, type Menu, type Production } from "@/db/schema";
import { wibDate } from "@/lib/dates";
import { formatQuantity } from "@/lib/money";
import { calculateCost, calculateProfit, type CostBreakdown, type Profit } from "@/lib/pricing";
import { assertUser, isFiniteNumber, UserError } from "./errors";
import { imageUrl } from "./images";

/** Nama bawaan saat aplikasi pertama kali dipakai. Bisa diubah di halaman Harga Produk. */
export const DEFAULT_PRODUCT_NAME = "Biwell Ginger Shot 65 ml";

export type ProductInput = {
  name: string;
  description?: string | null;
  imageId: string | null;
  active: boolean;
  /** Harga jual per botol (Rp). */
  price: number;
  /** Botol per batch resep. */
  batchYield: number;
  lowStockThreshold: number;
  /** Takaran bahan untuk satu batch. */
  composition: Array<{ ingredientId: number; quantity: number }>;
};

export type AdminProduct = Omit<Menu, "createdAt"> & {
  cost: CostBreakdown;
  profit: Profit;
  isLow: boolean;
};

export type PublicProduct = {
  id: number;
  name: string;
  description: string | null;
  imageUrl: string | null;
  price: number;
  stock: number;
  available: boolean;
};

/** Produk utama (yang pertama dibuat). Dibuat otomatis bila belum ada. */
async function productRow(db: Db): Promise<Menu> {
  const [row] = await db.select().from(menus).orderBy(asc(menus.id)).limit(1);
  if (row) return row;
  const [created] = await db.insert(menus).values({ name: DEFAULT_PRODUCT_NAME, batchYield: 1 }).returning();
  return created;
}

async function compositionOf(db: Db, menuId: number) {
  return db
    .select({
      ingredientId: ingredients.id,
      name: ingredients.name,
      unit: ingredients.unit,
      quantity: menuIngredients.quantity,
      pricePerUnit: ingredients.pricePerUnit,
    })
    .from(menuIngredients)
    .innerJoin(ingredients, eq(ingredients.id, menuIngredients.ingredientId))
    .where(eq(menuIngredients.menuId, menuId))
    .orderBy(asc(ingredients.name));
}

export async function getProduct(db: Db): Promise<AdminProduct> {
  const row = await productRow(db);
  const cost = calculateCost(await compositionOf(db, row.id), row.batchYield);
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { createdAt, ...rest } = row;
  return { ...rest, cost, profit: calculateProfit(row.price, cost.hpp), isLow: row.stock <= row.lowStockThreshold };
}

export async function getPublicProduct(db: Db): Promise<PublicProduct> {
  const p = await getProduct(db);
  return {
    id: p.id,
    name: p.name,
    description: p.description,
    imageUrl: imageUrl(p.imageId),
    price: p.price,
    stock: p.stock,
    available: p.active && p.price > 0 && p.stock > 0,
  };
}

export async function updateProduct(db: Db, input: ProductInput): Promise<void> {
  const name = (input.name ?? "").trim();
  assertUser(name.length > 0 && name.length <= 60, "Nama produk wajib diisi (maks 60 karakter)");
  const description = input.description?.trim() || null;
  assertUser(!description || description.length <= 200, "Deskripsi maksimal 200 karakter");
  assertUser(Number.isInteger(input.price) && input.price >= 0 && input.price <= 10_000_000, "Harga jual harus angka bulat 0 atau lebih");
  assertUser(Number.isInteger(input.batchYield) && input.batchYield >= 1 && input.batchYield <= 100_000, "Jumlah botol per batch harus angka bulat minimal 1");
  assertUser(Number.isInteger(input.lowStockThreshold) && input.lowStockThreshold >= 0, "Batas peringatan stok harus angka bulat 0 atau lebih");
  const composition = Array.isArray(input.composition) ? input.composition : [];
  const ids = new Set<number>();
  for (const c of composition) {
    assertUser(isFiniteNumber(c.quantity) && c.quantity > 0, "Takaran bahan harus lebih dari 0");
    assertUser(!ids.has(c.ingredientId), "Bahan yang sama tidak boleh dimasukkan dua kali");
    ids.add(c.ingredientId);
  }
  if (ids.size > 0) {
    const found = await db.select({ id: ingredients.id }).from(ingredients).where(inArray(ingredients.id, [...ids]));
    assertUser(found.length === ids.size, "Ada bahan yang tidak ditemukan");
  }
  const row = await productRow(db);
  await db.transaction(async (tx) => {
    await tx
      .update(menus)
      .set({
        name,
        description,
        imageId: input.imageId,
        active: input.active,
        price: input.price,
        batchYield: input.batchYield,
        lowStockThreshold: input.lowStockThreshold,
      })
      .where(eq(menus.id, row.id));
    await tx.delete(menuIngredients).where(eq(menuIngredients.menuId, row.id));
    if (composition.length > 0) {
      await tx
        .insert(menuIngredients)
        .values(composition.map((c) => ({ menuId: row.id, ingredientId: c.ingredientId, quantity: c.quantity })));
    }
  });
}

/**
 * Catat produksi: stok botol bertambah (batch × botol per batch),
 * stok bahan berkurang sesuai resep. Mengembalikan peringatan bila stok bahan menjadi minus.
 */
export async function recordProduction(
  db: Db,
  batches: number,
  now: Date = new Date(),
): Promise<{ bottles: number; warnings: string[] }> {
  assertUser(isFiniteNumber(batches) && batches > 0 && batches <= 1000, "Jumlah batch harus lebih dari 0");
  const product = await getProduct(db);
  assertUser(product.cost.lines.length > 0, "Isi dulu resep bahan per batch di halaman Harga Produk");
  const bottles = Math.round(batches * product.batchYield);
  assertUser(bottles >= 1, "Produksi minimal menghasilkan 1 botol");
  return db.transaction(async (tx) => {
    await tx
      .update(menus)
      .set({ stock: sql`${menus.stock} + ${bottles}` })
      .where(eq(menus.id, product.id));
    for (const l of product.cost.lines) {
      await tx
        .update(ingredients)
        .set({ stock: sql`${ingredients.stock} - ${l.quantity * batches}`, updatedAt: now })
        .where(eq(ingredients.id, l.ingredientId));
    }
    await tx.insert(productions).values({
      menuId: product.id,
      businessDate: wibDate(now),
      batches,
      bottles,
      cost: Math.round(product.cost.batchCost * batches * 100) / 100,
      createdAt: now,
    });
    const negative = await tx
      .select()
      .from(ingredients)
      .where(and(inArray(ingredients.id, product.cost.lines.map((l) => l.ingredientId)), lt(ingredients.stock, 0)))
      .orderBy(ingredients.name);
    return {
      bottles,
      warnings: negative.map((i) => `Stok ${i.name} menjadi minus (${formatQuantity(i.stock)} ${i.unit})`),
    };
  });
}

/** Koreksi stok botol (misalnya setelah hitung ulang, ada yang pecah atau kedaluwarsa). */
export async function setProductStock(db: Db, stock: number): Promise<void> {
  assertUser(Number.isInteger(stock) && stock >= 0, "Stok botol harus angka bulat 0 atau lebih");
  const row = await productRow(db);
  await db.update(menus).set({ stock }).where(eq(menus.id, row.id));
}

export async function listProductions(db: Db, limit = 10): Promise<Production[]> {
  return db.select().from(productions).orderBy(desc(productions.createdAt), desc(productions.id)).limit(limit);
}

/** Data produk untuk membuat pesanan: harga dan HPP saat ini. */
export async function getProductForOrder(
  db: Db,
  id: number,
): Promise<{ name: string; price: number; hpp: number; stock: number; active: boolean }> {
  const p = await getProduct(db);
  if (p.id !== id) throw new UserError("Produk tidak tersedia, silakan muat ulang halaman");
  return { name: p.name, price: p.price, hpp: p.cost.hpp, stock: p.stock, active: p.active };
}
