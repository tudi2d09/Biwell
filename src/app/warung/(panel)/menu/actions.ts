"use server";

import { redirect } from "next/navigation";
import { getDb } from "@/db/client";
import { requireAdmin } from "@/server/auth";
import { UserError } from "@/server/errors";
import { saveImage } from "@/server/images";
import { parseDecimal } from "@/lib/parse";
import { createMenu, deleteMenu, updateMenu } from "@/server/menus";

export type MenuFormResult = { error?: string };

export async function saveMenu(_prev: MenuFormResult, fd: FormData): Promise<MenuFormResult> {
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
    const input = {
      name: String(fd.get("name") ?? ""),
      category: String(fd.get("category") ?? ""),
      description: String(fd.get("description") ?? ""),
      imageId,
      active: fd.get("active") === "on",
      marginPercent: parseDecimal(fd.get("marginPercent")),
      composition,
    };
    const id = Number(fd.get("id") ?? 0);
    if (id) await updateMenu(db, id, input);
    else await createMenu(db, input);
  } catch (err) {
    if (err instanceof UserError) return { error: err.message };
    console.error(err);
    return { error: "Menu gagal disimpan. Coba lagi." };
  }
  redirect("/warung/menu");
}

export async function removeMenu(_prev: MenuFormResult, fd: FormData): Promise<MenuFormResult> {
  try {
    await requireAdmin();
    await deleteMenu(await getDb(), Number(fd.get("id")));
  } catch (err) {
    if (err instanceof UserError) return { error: err.message };
    console.error(err);
    return { error: "Menu gagal dihapus. Coba lagi." };
  }
  redirect("/warung/menu");
}
