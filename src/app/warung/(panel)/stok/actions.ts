"use server";

import { refresh } from "next/cache";
import { getDb } from "@/db/client";
import type { Unit } from "@/db/schema";
import { parseDecimal } from "@/lib/parse";
import { requireAdmin } from "@/server/auth";
import { UserError } from "@/server/errors";
import { adjustIngredientStock, createIngredient, deleteIngredient, restockIngredient, updateIngredient } from "@/server/ingredients";

export type FormResult = { error?: string; ok?: string; at?: number };

async function run(fn: () => Promise<string>): Promise<FormResult> {
  try {
    await requireAdmin();
    const ok = await fn();
    refresh();
    return { ok, at: Date.now() };
  } catch (err) {
    if (err instanceof UserError) return { error: err.message };
    console.error(err);
    return { error: "Gagal menyimpan. Coba lagi." };
  }
}

export async function saveIngredient(_prev: FormResult, fd: FormData): Promise<FormResult> {
  return run(async () => {
    const db = await getDb();
    const input = {
      name: String(fd.get("name") ?? ""),
      unit: String(fd.get("unit") ?? "") as Unit,
      pricePerUnit: parseDecimal(fd.get("pricePerUnit")),
      marginPercent: parseDecimal(fd.get("marginPercent")),
      lowStockThreshold: parseDecimal(fd.get("lowStockThreshold")),
    };
    const id = Number(fd.get("id") ?? 0);
    if (id) {
      await updateIngredient(db, id, input);
      return `${input.name.trim()} diperbarui`;
    }
    await createIngredient(db, { ...input, stock: parseDecimal(fd.get("stock")) });
    return `${input.name.trim()} ditambahkan`;
  });
}

export async function changeStock(_prev: FormResult, fd: FormData): Promise<FormResult> {
  return run(async () => {
    const db = await getDb();
    const id = Number(fd.get("id"));
    const amount = parseDecimal(fd.get("amount"));
    if (fd.get("mode") === "koreksi") {
      await adjustIngredientStock(db, id, amount);
      return "Stok dikoreksi";
    }
    await restockIngredient(db, id, amount);
    return "Stok ditambah";
  });
}

export async function removeIngredient(_prev: FormResult, fd: FormData): Promise<FormResult> {
  return run(async () => {
    await deleteIngredient(await getDb(), Number(fd.get("id")));
    return "Bahan dihapus";
  });
}
