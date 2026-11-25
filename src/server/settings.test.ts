import { beforeEach, describe, expect, it } from "vitest";
import { createTestDb } from "@/db/test-db";
import type { Db } from "@/db/client";
import { UserError } from "./errors";
import { getSettings, setShopOpen, updateSettings } from "./settings";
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
