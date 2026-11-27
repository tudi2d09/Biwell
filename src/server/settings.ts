import { eq } from "drizzle-orm";
import type { Db } from "@/db/client";
import { settings, type Settings } from "@/db/schema";
import { assertUser, UserError } from "./errors";
import { normalizeWaNumber } from "@/lib/whatsapp";
import { isValidTime, nextScheduleChange, shopStatus, type ShopStatus } from "@/lib/shop-status";

export async function getSettings(db: Db): Promise<Settings> {
  const [row] = await db.select().from(settings).where(eq(settings.id, 1));
  if (row) return row;
  const [created] = await db.insert(settings).values({ id: 1 }).onConflictDoNothing().returning();
  if (created) return created;
  const [again] = await db.select().from(settings).where(eq(settings.id, 1));
  return again;
}

/** Status warung yang berlaku sekarang (jadwal otomatis + tombol manual). */
export async function getShopStatus(db: Db, now: Date = new Date()): Promise<ShopStatus> {
  return shopStatus(await getSettings(db), now);
}

/**
 * Buka atau tutup warung untuk pesanan pembeli.
 * Bila jadwal aktif, tombol ini menimpa jadwal sampai jadwal berubah berikutnya.
 */
export async function setShopOpen(db: Db, open: boolean, now: Date = new Date()): Promise<Settings> {
  const current = await getSettings(db);
  const overrideUntil = current.scheduleEnabled ? nextScheduleChange(current, now) : null;
  const [row] = await db
    .update(settings)
    .set({ isOpen: open, closedAt: open ? null : now, overrideUntil })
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
  if (patch.openTime !== undefined) assertUser(isValidTime(patch.openTime), "Jam buka tidak valid (format 24 jam, contoh 08:00)");
  if (patch.closeTime !== undefined) assertUser(isValidTime(patch.closeTime), "Jam tutup tidak valid (format 24 jam, contoh 21:00)");
  if (patch.scheduleEnabled !== undefined || patch.openTime !== undefined || patch.closeTime !== undefined) {
    const current = await getSettings(db);
    const open = patch.openTime ?? current.openTime;
    const close = patch.closeTime ?? current.closeTime;
    assertUser(open !== close, "Jam buka dan jam tutup tidak boleh sama");
    // Jadwal berubah: tombol manual sebelumnya tidak berlaku lagi.
    patch = { ...patch, overrideUntil: null };
  }
  if (patch.shopName !== undefined) {
    patch = { ...patch, shopName: patch.shopName.trim() };
    assertUser(patch.shopName!.length > 0 && patch.shopName!.length <= 40, "Nama warung wajib diisi (maks 40 karakter)");
  }
  await getSettings(db);
  const [row] = await db.update(settings).set(patch).where(eq(settings.id, 1)).returning();
  return row;
}
