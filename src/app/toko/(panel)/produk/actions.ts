"use server";

import { refresh } from "next/cache";
import { getDb } from "@/db/client";
import type { Unit } from "@/db/schema";
import { parseDecimal } from "@/lib/parse";
import { requireAdmin } from "@/server/auth";
import { UserError } from "@/server/errors";
import { saveImage } from "@/server/images";
import { createIngredient } from "@/server/ingredients";
import { recordProduction, setProductStock, updateProduct } from "@/server/product";

export type ProductResult = { error?: string; ok?: string; at?: number };
export type NewIngredientResult = ProductResult & {
  ingredient?: { id: number; name: string; unit: Unit; pricePerUnit: number };
};

function fail(err: unknown, fallback: string): ProductResult {
  if (err instanceof UserError) return { error: err.message };
  console.error(err);
  return { error: fallback };
}

const productId = (fd: FormData) => Number(fd.get("productId"));

function wholeNumber(v: FormDataEntryValue | null): number {
  const s = String(v ?? "").replace(/[.\s]/g, "").trim();
  return /^\d+$/.test(s) ? Number(s) : NaN;
}

export async function saveProduct(_prev: ProductResult, fd: FormData): Promise<ProductResult> {
  try {
    await requireAdmin();
    const db = await getDb();
    let composition: Array<{ ingredientId: number; quantity: number }> = [];
    try {
      const raw = JSON.parse(String(fd.get("composition") ?? "[]"));
      if (Array.isArray(raw)) composition = raw.map((c) => ({ ingredientId: Number(c.ingredientId), quantity: Number(c.quantity) }));
    } catch {
      composition = [];
    }
    let imageId = String(fd.get("imageId") ?? "") || null;
    const photo = fd.get("photo");
    if (photo instanceof File && photo.size > 0) {
      imageId = await saveImage(db, { mime: photo.type, data: new Uint8Array(await photo.arrayBuffer()) });
    }
    if (fd.get("removePhoto") === "on") imageId = null;
    await updateProduct(db, productId(fd), {
      name: String(fd.get("name") ?? ""),
      description: String(fd.get("description") ?? ""),
      imageId,
      active: fd.get("active") === "on",
      price: wholeNumber(fd.get("price")),
      batchYield: wholeNumber(fd.get("batchYield")),
      lowStockThreshold: wholeNumber(fd.get("lowStockThreshold")),
      composition,
    });
    refresh();
    return { ok: "Harga produk disimpan", at: Date.now() };
  } catch (err) {
    return fail(err, "Gagal menyimpan. Coba lagi.");
  }
}

/** Tambah bahan baru langsung dari halaman Harga Produk (stok awal 0). */
export async function quickAddIngredient(_prev: NewIngredientResult, fd: FormData): Promise<NewIngredientResult> {
  try {
    await requireAdmin();
    const row = await createIngredient(await getDb(), {
      name: String(fd.get("name") ?? ""),
      unit: String(fd.get("unit") ?? "") as Unit,
      purchasePrice: parseDecimal(fd.get("purchasePrice")),
      purchaseQty: parseDecimal(fd.get("purchaseQty")),
      stock: 0,
      lowStockThreshold: 0,
    });
    return {
      ok: `${row.name} ditambahkan`,
      at: Date.now(),
      ingredient: { id: row.id, name: row.name, unit: row.unit, pricePerUnit: row.pricePerUnit },
    };
  } catch (err) {
    return fail(err, "Bahan gagal ditambahkan. Coba lagi.");
  }
}

export async function addProduction(_prev: ProductResult, fd: FormData): Promise<ProductResult> {
  try {
    await requireAdmin();
    const { bottles, warnings } = await recordProduction(await getDb(), productId(fd), parseDecimal(fd.get("batches")));
    refresh();
    return { ok: [`Produksi dicatat: +${bottles} botol.`, ...warnings].join(" "), at: Date.now() };
  } catch (err) {
    return fail(err, "Produksi gagal dicatat. Coba lagi.");
  }
}

export async function correctStock(_prev: ProductResult, fd: FormData): Promise<ProductResult> {
  try {
    await requireAdmin();
    await setProductStock(await getDb(), productId(fd), wholeNumber(fd.get("stock")));
    refresh();
    return { ok: "Stok botol dikoreksi", at: Date.now() };
  } catch (err) {
    return fail(err, "Gagal mengoreksi stok. Coba lagi.");
  }
}
