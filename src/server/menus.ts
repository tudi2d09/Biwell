import { and, asc, eq, inArray, ne, or } from "drizzle-orm";
import type { Db } from "@/db/client";
import { images, ingredients, menuIngredients, menus, settings, type Menu } from "@/db/schema";
import { calculateMenuPrice, isMenuAvailable, type PriceBreakdown } from "@/lib/pricing";
import { assertUser, isFiniteNumber, UserError } from "./errors";
import { imageUrl } from "./images";

export type MenuInput = {
  name: string;
  category: string | null;
  /** Deskripsi singkat untuk pembeli, opsional (maks 200 karakter). */
  description?: string | null;
  imageId: string | null;
  active: boolean;
  /** Margin menu (%) di atas HPP. */
  marginPercent: number;
  composition: Array<{ ingredientId: number; quantity: number }>;
};

export type AdminMenu = {
  id: number;
  name: string;
  category: string | null;
  description: string | null;
  imageId: string | null;
  active: boolean;
  available: boolean;
  breakdown: PriceBreakdown;
};

export type PublicMenu = {
  id: number;
  name: string;
  category: string | null;
  description: string | null;
  imageUrl: string | null;
  price: number;
  available: boolean;
};

/** Hitung harga & ketersediaan untuk daftar menu dari data bahan terbaru. */
async function withPricing(db: Db, rows: Menu[]): Promise<AdminMenu[]> {
  if (rows.length === 0) return [];
  const comp = await db
    .select({
      menuId: menuIngredients.menuId,
      quantity: menuIngredients.quantity,
      ingredientId: ingredients.id,
      name: ingredients.name,
      unit: ingredients.unit,
      pricePerUnit: ingredients.pricePerUnit,
      stock: ingredients.stock,
    })
    .from(menuIngredients)
    .innerJoin(ingredients, eq(ingredients.id, menuIngredients.ingredientId))
    .where(inArray(menuIngredients.menuId, rows.map((r) => r.id)))
    .orderBy(asc(ingredients.name));

  return rows.map((m) => {
    const lines = comp.filter((c) => c.menuId === m.id);
    return {
      id: m.id,
      name: m.name,
      category: m.category,
      description: m.description,
      imageId: m.imageId,
      active: m.active,
      available: isMenuAvailable(lines),
      breakdown: calculateMenuPrice(
        lines.map(({ ingredientId, name, unit, quantity, pricePerUnit }) => ({ ingredientId, name, unit, quantity, pricePerUnit })),
        m.marginPercent,
      ),
    };
  });
}

async function validate(db: Db, input: MenuInput) {
  const name = (input.name ?? "").trim();
  assertUser(name.length > 0 && name.length <= 60, "Nama menu wajib diisi (maks 60 karakter)");
  const category = input.category?.trim() || null;
  assertUser(!category || category.length <= 40, "Kategori maksimal 40 karakter");
  const description = input.description?.trim() || null;
  assertUser(!description || description.length <= 200, "Deskripsi maksimal 200 karakter");
  assertUser(
    isFiniteNumber(input.marginPercent) && input.marginPercent >= 0 && input.marginPercent <= 1000,
    "Margin harus angka 0 sampai 1000%",
  );
  assertUser(Array.isArray(input.composition) && input.composition.length > 0, "Menu harus punya minimal satu bahan");
  const ids = new Set<number>();
  for (const c of input.composition) {
    assertUser(isFiniteNumber(c.quantity) && c.quantity > 0, "Takaran bahan harus lebih dari 0");
    assertUser(!ids.has(c.ingredientId), "Bahan yang sama tidak boleh dimasukkan dua kali");
    ids.add(c.ingredientId);
  }
  const found = await db
    .select({ id: ingredients.id })
    .from(ingredients)
    .where(inArray(ingredients.id, [...ids]));
  assertUser(found.length === ids.size, "Ada bahan yang tidak ditemukan");
  return { name, category, description };
}

export async function createMenu(db: Db, input: MenuInput): Promise<number> {
  const { name, category, description } = await validate(db, input);
  return db.transaction(async (tx) => {
    const [row] = await tx
      .insert(menus)
      .values({ name, category, description, imageId: input.imageId, active: input.active, marginPercent: input.marginPercent })
      .returning({ id: menus.id });
    await tx
      .insert(menuIngredients)
      .values(input.composition.map((c) => ({ menuId: row.id, ingredientId: c.ingredientId, quantity: c.quantity })));
    return row.id;
  });
}

export async function updateMenu(db: Db, id: number, input: MenuInput): Promise<void> {
  const [existing] = await db.select({ id: menus.id }).from(menus).where(eq(menus.id, id));
  if (!existing) throw new UserError("Menu tidak ditemukan");
  const { name, category, description } = await validate(db, input);
  await db.transaction(async (tx) => {
    await tx
      .update(menus)
      .set({ name, category, description, imageId: input.imageId, active: input.active, marginPercent: input.marginPercent })
      .where(eq(menus.id, id));
    await tx.delete(menuIngredients).where(eq(menuIngredients.menuId, id));
    await tx
      .insert(menuIngredients)
      .values(input.composition.map((c) => ({ menuId: id, ingredientId: c.ingredientId, quantity: c.quantity })));
  });
}

/**
 * Hapus menu beserta komposisinya. Riwayat pesanan tidak berubah karena
 * item pesanan menyimpan nama dan harga menu saat dipesan.
 * Foto menu ikut dihapus bila tidak dipakai menu lain, logo, atau QRIS.
 */
export async function deleteMenu(db: Db, id: number): Promise<void> {
  const [menu] = await db.select().from(menus).where(eq(menus.id, id));
  if (!menu) throw new UserError("Menu tidak ditemukan");
  await db.transaction(async (tx) => {
    await tx.delete(menus).where(eq(menus.id, id));
    if (!menu.imageId) return;
    const [otherMenu] = await tx
      .select({ id: menus.id })
      .from(menus)
      .where(and(eq(menus.imageId, menu.imageId), ne(menus.id, id)));
    const [inSettings] = await tx
      .select({ id: settings.id })
      .from(settings)
      .where(or(eq(settings.logoImageId, menu.imageId), eq(settings.qrisImageId, menu.imageId)));
    if (!otherMenu && !inSettings) await tx.delete(images).where(eq(images.id, menu.imageId));
  });
}

export async function getMenuForAdmin(db: Db, id: number): Promise<AdminMenu> {
  const rows = await db.select().from(menus).where(eq(menus.id, id));
  if (rows.length === 0) throw new UserError("Menu tidak ditemukan");
  return (await withPricing(db, rows))[0];
}

export async function listMenusForAdmin(db: Db): Promise<AdminMenu[]> {
  const rows = await db.select().from(menus).orderBy(asc(menus.category), asc(menus.name));
  return withPricing(db, rows);
}

export async function listMenusForPublic(db: Db): Promise<PublicMenu[]> {
  const rows = await db.select().from(menus).where(eq(menus.active, true)).orderBy(asc(menus.category), asc(menus.name));
  return (await withPricing(db, rows)).map((m) => ({
    id: m.id,
    name: m.name,
    category: m.category,
    description: m.description,
    imageUrl: imageUrl(m.imageId),
    price: m.breakdown.price,
    available: m.available,
  }));
}

export async function getMenusForOrder(
  db: Db,
  ids: number[],
): Promise<Map<number, { name: string; price: number; available: boolean; active: boolean }>> {
  const valid = ids.filter((id) => Number.isInteger(id));
  if (valid.length === 0) return new Map();
  const rows = await db.select().from(menus).where(inArray(menus.id, valid));
  const priced = await withPricing(db, rows);
  return new Map(
    priced.map((m) => [m.id, { name: m.name, price: m.breakdown.price, available: m.available, active: m.active }]),
  );
}
