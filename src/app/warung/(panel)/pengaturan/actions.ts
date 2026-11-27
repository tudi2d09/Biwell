"use server";

import { refresh } from "next/cache";
import { getDb } from "@/db/client";
import { requireAdmin } from "@/server/auth";
import { UserError } from "@/server/errors";
import { saveImage } from "@/server/images";
import { updateSettings } from "@/server/settings";
import { changePassword, createUser, deleteUser } from "@/server/users";

export type SettingsResult = { error?: string; ok?: string; at?: number };

async function run(fn: (admin: { userId: number }) => Promise<string>): Promise<SettingsResult> {
  try {
    const admin = await requireAdmin();
    const ok = await fn(admin);
    refresh();
    return { ok, at: Date.now() };
  } catch (err) {
    if (err instanceof UserError) return { error: err.message };
    console.error(err);
    return { error: "Gagal menyimpan. Coba lagi." };
  }
}

export async function saveShop(_prev: SettingsResult, fd: FormData): Promise<SettingsResult> {
  return run(async () => {
    await updateSettings(await getDb(), {
      shopName: String(fd.get("shopName") ?? ""),
      paperWidth: Number(fd.get("paperWidth")),
      autoPrint: fd.get("autoPrint") === "on",
      whatsappNumber: String(fd.get("whatsappNumber") ?? ""),
    });
    return "Pengaturan warung disimpan";
  });
}

export async function saveSchedule(_prev: SettingsResult, fd: FormData): Promise<SettingsResult> {
  return run(async () => {
    const enabled = fd.get("scheduleEnabled") === "on";
    await updateSettings(await getDb(), {
      scheduleEnabled: enabled,
      openTime: String(fd.get("openTime") ?? ""),
      closeTime: String(fd.get("closeTime") ?? ""),
    });
    return enabled ? "Jadwal disimpan. Warung buka dan tutup otomatis." : "Jadwal otomatis dimatikan. Buka/tutup lewat tombol di halaman Pesanan.";
  });
}

export async function saveShopImage(_prev: SettingsResult, fd: FormData): Promise<SettingsResult> {
  return run(async () => {
    const db = await getDb();
    const kind = fd.get("kind") === "logo" ? "logo" : "qris";
    const key = kind === "logo" ? "logoImageId" : "qrisImageId";
    if (fd.get("remove") === "1") {
      await updateSettings(db, { [key]: null });
      return kind === "logo" ? "Logo dihapus" : "Gambar QRIS dihapus";
    }
    const file = fd.get("file");
    if (!(file instanceof File) || file.size === 0) throw new UserError("Pilih gambar terlebih dahulu");
    const id = await saveImage(db, { mime: file.type, data: new Uint8Array(await file.arrayBuffer()) });
    await updateSettings(db, { [key]: id });
    return kind === "logo" ? "Logo disimpan" : "Gambar QRIS disimpan";
  });
}

export async function savePassword(_prev: SettingsResult, fd: FormData): Promise<SettingsResult> {
  return run(async (admin) => {
    const next = String(fd.get("newPassword") ?? "");
    if (next !== String(fd.get("confirmPassword") ?? "")) throw new UserError("Konfirmasi password baru tidak sama");
    await changePassword(await getDb(), admin.userId, String(fd.get("oldPassword") ?? ""), next);
    return "Password diganti";
  });
}

export async function removeAccount(_prev: SettingsResult, fd: FormData): Promise<SettingsResult> {
  return run(async (admin) => {
    await deleteUser(await getDb(), Number(fd.get("id")), admin.userId);
    return "Akun dihapus";
  });
}

export async function addAccount(_prev: SettingsResult, fd: FormData): Promise<SettingsResult> {
  return run(async () => {
    const username = String(fd.get("username") ?? "");
    await createUser(await getDb(), username, String(fd.get("password") ?? ""));
    return `Akun ${username.trim().toLowerCase()} dibuat`;
  });
}
