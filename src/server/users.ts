import bcrypt from "bcryptjs";
import { count, eq, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { users } from "@/db/schema";
import { assertUser, UserError } from "./errors";

const USERNAME_RE = /^[a-z0-9_]{3,30}$/;

function normalize(username: string): string {
  return (username ?? "").trim().toLowerCase();
}

function checkPassword(password: string) {
  assertUser(typeof password === "string" && password.length >= 8, "Password minimal 8 karakter");
  assertUser(password.length <= 72, "Password maksimal 72 karakter");
}

export async function createUser(db: Db, username: string, password: string): Promise<void> {
  const name = normalize(username);
  assertUser(USERNAME_RE.test(name), "Username 3–30 karakter: huruf kecil, angka, atau _");
  checkPassword(password);
  const [exists] = await db.select({ id: users.id }).from(users).where(eq(users.username, name));
  assertUser(!exists, `Username "${name}" sudah dipakai`);
  await db.insert(users).values({ username: name, passwordHash: await bcrypt.hash(password, 10) });
}

export async function verifyCredentials(
  db: Db,
  username: string,
  password: string,
): Promise<{ id: number; username: string } | null> {
  const [row] = await db.select().from(users).where(eq(users.username, normalize(username)));
  if (!row || typeof password !== "string") return null;
  return (await bcrypt.compare(password, row.passwordHash)) ? { id: row.id, username: row.username } : null;
}

export async function changePassword(db: Db, userId: number, oldPassword: string, newPassword: string): Promise<void> {
  const [row] = await db.select().from(users).where(eq(users.id, userId));
  if (!row) throw new UserError("Akun tidak ditemukan");
  assertUser(await bcrypt.compare(oldPassword ?? "", row.passwordHash), "Password lama salah");
  checkPassword(newPassword);
  await db.update(users).set({ passwordHash: await bcrypt.hash(newPassword, 10) }).where(eq(users.id, userId));
}

export async function listUsernames(db: Db): Promise<string[]> {
  const rows = await db.select({ username: users.username }).from(users).orderBy(users.username);
  return rows.map((r) => r.username);
}

export async function countUsers(db: Db): Promise<number> {
  const [{ n }] = await db.select({ n: count() }).from(users);
  return Number(n);
}

export async function getUserById(db: Db, id: number): Promise<{ id: number; username: string } | null> {
  if (!Number.isInteger(id)) return null;
  const [row] = await db.select({ id: users.id, username: users.username }).from(users).where(eq(users.id, id));
  return row ?? null;
}

/** Hapus akun toko. Akun sendiri dan akun terakhir tidak bisa dihapus. */
export async function deleteUser(db: Db, id: number, currentUserId: number): Promise<void> {
  assertUser(id !== currentUserId, "Tidak bisa menghapus akun yang sedang dipakai");
  const target = await getUserById(db, id);
  if (!target) throw new UserError("Akun tidak ditemukan");
  assertUser((await countUsers(db)) > 1, "Akun terakhir tidak bisa dihapus");
  await db.delete(users).where(eq(users.id, id));
}

export async function listUsers(db: Db): Promise<Array<{ id: number; username: string }>> {
  return db.select({ id: users.id, username: users.username }).from(users).orderBy(users.username);
}

/**
 * Buat akun pemilik pertama dari halaman login (aplikasi baru, belum ada akun sama sekali).
 * Ditolak bila sudah ada akun, sehingga hanya bisa dipakai sekali.
 */
export async function createFirstUser(db: Db, username: string, password: string): Promise<{ id: number; username: string }> {
  return db.transaction(async (tx) => {
    // Kunci agar dua permintaan bersamaan tidak sama-sama membuat akun pertama.
    await tx.execute(sql`select pg_advisory_xact_lock(424242)`);
    assertUser((await countUsers(tx as unknown as Db)) === 0, "Akun pemilik sudah dibuat. Silakan masuk.");
    await createUser(tx as unknown as Db, username, password);
    const [row] = await tx.select({ id: users.id, username: users.username }).from(users);
    return row;
  });
}
