import { eq } from "drizzle-orm";
import type { Db } from "@/db/client";
import { settings, type Settings } from "@/db/schema";
import { assertUser, UserError } from "./errors";
import { normalizeWaNumber } from "@/lib/whatsapp";

export async function getSettings(db: Db): Promise<Settings> {
  const [row] = await db.select().from(settings).where(eq(settings.id, 1));
  if (row) return row;
  const [created] = await db.insert(settings).values({ id: 1 }).onConflictDoNothing().returning();
  if (created) return created;
  const [again] = await db.select().from(settings).where(eq(settings.id, 1));
  return again;
}

/** Buka atau tutup warung untuk pesanan pembeli. */
export async function setShopOpen(db: Db, open: boolean, now: Date = new Date()): Promise<Settings> {
  await getSettings(db);
  const [row] = await db
    .update(settings)
    .set({ isOpen: open, closedAt: open ? null : now })
    .where(eq(settings.id, 1))
    .returning();
  return row;
}

export async function updateSettings(db: Db, patch: Partial<Omit<Settings, "id">>): Promise<Settings> {
  if (patch.paperWidth !== undefined) {
    assertUser(patch.paperWidth === 58 || patch.paperWidth === 80, "Lebar kertas harus 58 mm atau 80 mm");
  }
  if (patch.whatsappNumber !== undefined) {
    try {
      patch = { ...patch, whatsappNumber: normalizeWaNumber(patch.whatsappNumber) };
    } catch (err) {
      throw new UserError((err as Error).message);
    }
  }
  if (patch.shopName !== undefined) {
    patch = { ...patch, shopName: patch.shopName.trim() };
    assertUser(patch.shopName!.length > 0 && patch.shopName!.length <= 40, "Nama warung wajib diisi (maks 40 karakter)");
  }
  await getSettings(db);
  const [row] = await db.update(settings).set(patch).where(eq(settings.id, 1)).returning();
  return row;
}
