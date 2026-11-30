import { beforeEach, describe, expect, it } from "vitest";
import { createTestDb } from "@/db/test-db";
import type { Db } from "@/db/client";
import { users } from "@/db/schema";
import { UserError } from "./errors";
import { changePassword, countUsers, createFirstUser, createUser, deleteUser, getUserById, verifyCredentials } from "./users";

let db: Db;
beforeEach(async () => {
  db = await createTestDb();
});

describe("akun toko", () => {
  it("login benar mengembalikan user", async () => {
    await createUser(db, "kasir", "rahasia123");
    expect(await verifyCredentials(db, "kasir", "rahasia123")).toMatchObject({ username: "kasir" });
  });

  it("username tidak peka huruf besar saat login", async () => {
    await createUser(db, "kasir", "rahasia123");
    expect(await verifyCredentials(db, " Kasir ", "rahasia123")).not.toBeNull();
  });

  it("password salah → null", async () => {
    await createUser(db, "kasir", "rahasia123");
    expect(await verifyCredentials(db, "kasir", "salah12345")).toBeNull();
  });

  it("username tidak ada → null", async () => {
    expect(await verifyCredentials(db, "siapa", "rahasia123")).toBeNull();
  });

  it("username duplikat ditolak", async () => {
    await createUser(db, "kasir", "rahasia123");
    await expect(createUser(db, "kasir", "rahasia456")).rejects.toThrow(UserError);
  });

  it("password kurang dari 8 karakter ditolak", async () => {
    await expect(createUser(db, "kasir", "1234567")).rejects.toThrow(UserError);
  });

  it("username dengan karakter tidak valid ditolak", async () => {
    await expect(createUser(db, "ka sir!", "rahasia123")).rejects.toThrow(UserError);
  });

  it("password disimpan dalam bentuk hash", async () => {
    await createUser(db, "kasir", "rahasia123");
    const [row] = await db.select().from(users);
    expect(row.passwordHash).not.toBe("rahasia123");
    expect(row.passwordHash.length).toBeGreaterThan(20);
  });

  it("ganti password butuh password lama yang benar", async () => {
    await createUser(db, "kasir", "rahasia123");
    const u = (await verifyCredentials(db, "kasir", "rahasia123"))!;
    await expect(changePassword(db, u.id, "salah12345", "baru123456")).rejects.toThrow("Password lama salah");
    await changePassword(db, u.id, "rahasia123", "baru123456");
    expect(await verifyCredentials(db, "kasir", "baru123456")).not.toBeNull();
    expect(await verifyCredentials(db, "kasir", "rahasia123")).toBeNull();
  });

  it("countUsers menghitung akun", async () => {
    expect(await countUsers(db)).toBe(0);
    await createUser(db, "kasir", "rahasia123");
    expect(await countUsers(db)).toBe(1);
  });
});

describe("hapus akun", () => {
  it("akun yang dihapus tidak bisa login dan tidak ditemukan", async () => {
    await createUser(db, "kasir", "rahasia123");
    await createUser(db, "pemilik", "rahasia123");
    const u = (await verifyCredentials(db, "kasir", "rahasia123"))!;
    await deleteUser(db, u.id, 999);
    expect(await verifyCredentials(db, "kasir", "rahasia123")).toBeNull();
    expect(await getUserById(db, u.id)).toBeNull();
  });

  it("akun terakhir tidak bisa dihapus", async () => {
    await createUser(db, "kasir", "rahasia123");
    const u = (await verifyCredentials(db, "kasir", "rahasia123"))!;
    await expect(deleteUser(db, u.id, 999)).rejects.toThrow("Akun terakhir tidak bisa dihapus");
  });

  it("tidak bisa menghapus akun sendiri", async () => {
    await createUser(db, "kasir", "rahasia123");
    await createUser(db, "pemilik", "rahasia123");
    const u = (await verifyCredentials(db, "kasir", "rahasia123"))!;
    await expect(deleteUser(db, u.id, u.id)).rejects.toThrow(UserError);
  });

  it("getUserById mengembalikan akun yang ada", async () => {
    await createUser(db, "kasir", "rahasia123");
    const u = (await verifyCredentials(db, "kasir", "rahasia123"))!;
    expect(await getUserById(db, u.id)).toEqual({ id: u.id, username: "kasir" });
  });
});

describe("akun pemilik pertama", () => {
  it("dibuat bila belum ada akun, lalu bisa login", async () => {
    const u = await createFirstUser(db, "Pemilik", "rahasia-123");
    expect(u.username).toBe("pemilik");
    expect(await verifyCredentials(db, "pemilik", "rahasia-123")).toEqual(u);
  });

  it("ditolak bila sudah ada akun", async () => {
    await createUser(db, "kasir", "password-1");
    await expect(createFirstUser(db, "penyusup", "password-2")).rejects.toThrow("Akun pemilik sudah dibuat");
    expect(await countUsers(db)).toBe(1);
  });

  it("dua permintaan bersamaan hanya membuat satu akun", async () => {
    const r = await Promise.allSettled([createFirstUser(db, "satu", "password-1"), createFirstUser(db, "dua", "password-2")]);
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    expect(await countUsers(db)).toBe(1);
  });

  it("aturan username dan password tetap berlaku", async () => {
    await expect(createFirstUser(db, "ab", "password-1")).rejects.toThrow(UserError);
    await expect(createFirstUser(db, "pemilik", "pendek")).rejects.toThrow("minimal 8");
  });
});
