import { asc, eq, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { ingredients, menuIngredients, menus, UNITS, type Ingredient, type Unit } from "@/db/schema";
import { unitPriceFromPurchase } from "@/lib/pricing";
import { assertUser, isFiniteNumber, UserError } from "./errors";

export type IngredientInput = {
  name: string;
  unit: Unit;
  stock: number;
  /** Harga beli (Rp) untuk `purchaseQty` satuan. Contoh: Rp45.000 untuk 1.000 gram jahe. */
  purchasePrice: number;
  purchaseQty: number;
  lowStockThreshold: number;
};

export type IngredientWithStatus = Ingredient & { isLow: boolean };

function nonNegative(n: unknown, label: string): number {
  assertUser(isFiniteNumber(n) && n >= 0, `${label} harus angka 0 atau lebih`);
  return n;
}

async function validate(db: Db, input: Omit<IngredientInput, "stock">, exceptId?: number) {
  const name = (input.name ?? "").trim();
  assertUser(name.length > 0 && name.length <= 60, "Nama bahan wajib diisi (maks 60 karakter)");
  assertUser((UNITS as readonly string[]).includes(input.unit), "Satuan tidak dikenal");
  nonNegative(input.purchasePrice, "Harga beli");
  assertUser(isFiniteNumber(input.purchaseQty) && input.purchaseQty > 0, "Isi/jumlah beli harus lebih dari 0");
  nonNegative(input.lowStockThreshold, "Batas peringatan stok");
  const dup = await db
    .select({ id: ingredients.id })
    .from(ingredients)
    .where(sql`lower(${ingredients.name}) = lower(${name})`);
  assertUser(dup.every((d) => d.id === exceptId), `Bahan "${name}" sudah ada`);
  return name;
}

async function getOrThrow(db: Db, id: number): Promise<Ingredient> {
  const [row] = await db.select().from(ingredients).where(eq(ingredients.id, id));
  if (!row) throw new UserError("Bahan tidak ditemukan");
  return row;
}

export async function createIngredient(db: Db, input: IngredientInput): Promise<Ingredient> {
  const name = await validate(db, input);
  const stock = nonNegative(input.stock, "Stok");
  const [row] = await db
    .insert(ingredients)
    .values({
      name,
      unit: input.unit,
      stock,
      purchasePrice: input.purchasePrice,
      purchaseQty: input.purchaseQty,
      pricePerUnit: unitPriceFromPurchase(input.purchasePrice, input.purchaseQty),
      lowStockThreshold: input.lowStockThreshold,
    })
    .returning();
  return row;
}

export async function updateIngredient(db: Db, id: number, input: Omit<IngredientInput, "stock">): Promise<void> {
  const current = await getOrThrow(db, id);
  const name = await validate(db, input, id);
  if (input.unit !== current.unit) {
    const used = await menusUsing(db, id);
    if (used.length > 0) {
      throw new UserError(`Satuan tidak bisa diganti karena bahan dipakai di resep: ${used.join(", ")}`);
    }
  }
  await db
    .update(ingredients)
    .set({
      name,
      unit: input.unit,
      purchasePrice: input.purchasePrice,
      purchaseQty: input.purchaseQty,
      pricePerUnit: unitPriceFromPurchase(input.purchasePrice, input.purchaseQty),
      lowStockThreshold: input.lowStockThreshold,
      updatedAt: new Date(),
    })
    .where(eq(ingredients.id, id));
}

export async function restockIngredient(db: Db, id: number, amount: number): Promise<void> {
  assertUser(isFiniteNumber(amount) && amount > 0, "Jumlah tambah stok harus lebih dari 0");
  await getOrThrow(db, id);
  await db
    .update(ingredients)
    .set({ stock: sql`${ingredients.stock} + ${amount}`, updatedAt: new Date() })
    .where(eq(ingredients.id, id));
}

export async function adjustIngredientStock(db: Db, id: number, newStock: number): Promise<void> {
  nonNegative(newStock, "Stok");
  await getOrThrow(db, id);
  await db.update(ingredients).set({ stock: newStock, updatedAt: new Date() }).where(eq(ingredients.id, id));
}

async function menusUsing(db: Db, ingredientId: number): Promise<string[]> {
  const rows = await db
    .select({ name: menus.name })
    .from(menuIngredients)
    .innerJoin(menus, eq(menus.id, menuIngredients.menuId))
    .where(eq(menuIngredients.ingredientId, ingredientId))
    .orderBy(asc(menus.name));
  return rows.map((r) => r.name);
}

export async function deleteIngredient(db: Db, id: number): Promise<void> {
  await getOrThrow(db, id);
  const used = await menusUsing(db, id);
  if (used.length > 0) {
    throw new UserError(`Bahan masih dipakai di resep: ${used.join(", ")}`);
  }
  await db.delete(ingredients).where(eq(ingredients.id, id));
}

export async function listIngredients(db: Db): Promise<IngredientWithStatus[]> {
  const rows = await db.select().from(ingredients).orderBy(asc(ingredients.name));
  return rows.map((r) => ({ ...r, isLow: r.stock <= r.lowStockThreshold }));
}

export async function listLowStock(db: Db): Promise<IngredientWithStatus[]> {
  return (await listIngredients(db)).filter((i) => i.isLow);
}
