import bcrypt from "bcryptjs";
import { count, eq } from "drizzle-orm";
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
