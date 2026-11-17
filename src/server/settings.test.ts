import { beforeEach, describe, expect, it } from "vitest";
import { createTestDb } from "@/db/test-db";
import type { Db } from "@/db/client";
import { UserError } from "./errors";
import { getSettings, updateSettings } from "./settings";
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
