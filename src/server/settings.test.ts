import { beforeEach, describe, expect, it } from "vitest";
import { createTestDb } from "@/db/test-db";
import type { Db } from "@/db/client";
import { UserError } from "./errors";
import { getSettings, getShopStatus, setShopOpen, updateSettings } from "./settings";
import { getImage, saveImage } from "./images";

let db: Db;
beforeEach(async () => {
  db = await createTestDb();
});

describe("pengaturan", () => {
  it("database kosong memberi pengaturan default YANBENJO", async () => {
    const s = await getSettings(db);
    expect(s).toMatchObject({ shopName: "YANBENJO", paperWidth: 58, autoPrint: true, qrisImageId: null });
  });

  it("lebar kertas selain 58/80 ditolak", async () => {
    await expect(updateSettings(db, { paperWidth: 70 })).rejects.toThrow(UserError);
  });

  it("nama warung kosong ditolak", async () => {
    await expect(updateSettings(db, { shopName: " " })).rejects.toThrow(UserError);
  });

  it("perubahan tersimpan", async () => {
    await updateSettings(db, { paperWidth: 80, autoPrint: false });
    expect(await getSettings(db)).toMatchObject({ paperWidth: 80, autoPrint: false });
  });
});

describe("gambar", () => {
  it("menyimpan dan membaca kembali PNG", async () => {
    const data = new Uint8Array([137, 80, 78, 71]);
    const id = await saveImage(db, { mime: "image/png", data });
    const img = await getImage(db, id);
    expect(img?.mime).toBe("image/png");
    expect(Array.from(img!.data)).toEqual([137, 80, 78, 71]);
  });

  it("tipe file selain gambar ditolak", async () => {
    await expect(saveImage(db, { mime: "text/plain", data: new Uint8Array(1) })).rejects.toThrow(UserError);
  });

  it("gambar lebih dari 1 MB ditolak", async () => {
    await expect(saveImage(db, { mime: "image/png", data: new Uint8Array(1_000_001) })).rejects.toThrow(UserError);
  });

  it("id tidak dikenal → null", async () => {
    expect(await getImage(db, "00000000-0000-0000-0000-000000000000")).toBeNull();
  });
});

describe("buka/tutup warung", () => {
  it("warung buka secara bawaan", async () => {
    expect(await getSettings(db)).toMatchObject({ isOpen: true, closedAt: null });
  });

  it("menutup mencatat waktu tutup, membuka menghapusnya", async () => {
    const now = new Date("2026-11-23T14:00:00Z");
    await setShopOpen(db, false, now);
    expect(await getSettings(db)).toMatchObject({ isOpen: false, closedAt: now });
    await setShopOpen(db, true, new Date("2026-11-24T01:00:00Z"));
    expect(await getSettings(db)).toMatchObject({ isOpen: true, closedAt: null });
  });
});

describe("nomor WhatsApp warung", () => {
  it("disimpan dalam format WhatsApp", async () => {
    await updateSettings(db, { whatsappNumber: "+62 811 2222 3333" });
    expect((await getSettings(db)).whatsappNumber).toBe("6281122223333");
  });

  it("boleh dikosongkan", async () => {
    await updateSettings(db, { whatsappNumber: "0811-2222-3333" });
    await updateSettings(db, { whatsappNumber: "" });
    expect((await getSettings(db)).whatsappNumber).toBeNull();
  });

  it("nomor tidak valid ditolak", async () => {
    await expect(updateSettings(db, { whatsappNumber: "12" })).rejects.toThrow(UserError);
  });
});

describe("jadwal buka otomatis", () => {
  const wib = (s: string) => new Date(`${s}:00+07:00`);

  it("jadwal mati secara bawaan, jam bawaan 08:00–21:00", async () => {
    expect(await getSettings(db)).toMatchObject({ scheduleEnabled: false, openTime: "08:00", closeTime: "21:00" });
  });

  it("jam tidak valid atau jam buka sama dengan jam tutup ditolak", async () => {
    await expect(updateSettings(db, { openTime: "8:00" })).rejects.toThrow("Jam buka tidak valid");
    await expect(updateSettings(db, { closeTime: "25:00" })).rejects.toThrow("Jam tutup tidak valid");
    await expect(updateSettings(db, { scheduleEnabled: true, openTime: "09:00", closeTime: "09:00" })).rejects.toThrow(
      "Jam buka dan jam tutup tidak boleh sama",
    );
  });

  it("status mengikuti jadwal", async () => {
    await updateSettings(db, { scheduleEnabled: true, openTime: "08:00", closeTime: "21:00" });
    expect((await getShopStatus(db, wib("2026-11-27T12:00"))).isOpen).toBe(true);
    expect((await getShopStatus(db, wib("2026-11-27T22:00"))).isOpen).toBe(false);
  });

  it("tutup manual saat jam buka berlaku sampai jadwal berubah berikutnya", async () => {
    await updateSettings(db, { scheduleEnabled: true, openTime: "08:00", closeTime: "21:00" });
    await setShopOpen(db, false, wib("2026-11-27T15:00"));
    expect((await getShopStatus(db, wib("2026-11-27T16:00"))).isOpen).toBe(false);
    expect((await getSettings(db)).overrideUntil).toEqual(wib("2026-11-27T21:00"));
    // Besok pagi jam buka, jadwal kembali berlaku.
    expect((await getShopStatus(db, wib("2026-11-28T08:00"))).isOpen).toBe(true);
  });

  it("buka manual di luar jam berlaku sampai jam tutup berikutnya", async () => {
    await updateSettings(db, { scheduleEnabled: true, openTime: "08:00", closeTime: "21:00" });
    await setShopOpen(db, true, wib("2026-11-27T07:00"));
    expect((await getShopStatus(db, wib("2026-11-27T07:30"))).isOpen).toBe(true);
    expect((await getShopStatus(db, wib("2026-11-27T21:30"))).isOpen).toBe(false);
  });

  it("mengubah jadwal menghapus penimpaan manual", async () => {
    await updateSettings(db, { scheduleEnabled: true });
    await setShopOpen(db, false, wib("2026-11-27T15:00"));
    await updateSettings(db, { closeTime: "22:00" });
    expect((await getSettings(db)).overrideUntil).toBeNull();
  });
});
