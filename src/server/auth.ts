import "server-only";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { getIronSession, type SessionOptions } from "iron-session";
import { getDb } from "@/db/client";
import { UserError } from "./errors";
import { getUserById } from "./users";

export const SESSION_COOKIE = "kasir_session";

type SessionData = { userId?: number; username?: string };

function sessionOptions(): SessionOptions {
  const secret = process.env.SESSION_SECRET ?? "";
  if (secret.length < 32) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("SESSION_SECRET wajib diisi minimal 32 karakter");
    }
    return { ...base, password: "dev-only-secret-kasir-yanbenjo-please-change" };
  }
  return { ...base, password: secret };
}

const base = {
  cookieName: SESSION_COOKIE,
  ttl: 12 * 60 * 60,
  cookieOptions: {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
  },
};

export async function getSession() {
  // iron-session memakai Date.now(); pastikan hanya berjalan per-request, bukan saat prerender.
  await connection();
  return getIronSession<SessionData>(await cookies(), sessionOptions());
}

/** Untuk halaman: kembalikan null bila belum login atau akunnya sudah dihapus. */
export async function currentAdmin(): Promise<{ userId: number; username: string } | null> {
  const session = await getSession();
  if (!session.userId) return null;
  // Periksa ke database agar akun yang dihapus langsung kehilangan akses.
  const user = await getUserById(await getDb(), session.userId);
  return user ? { userId: user.id, username: user.username } : null;
}

/** Wajib dipanggil di setiap halaman, server action, dan route warung. */
export async function requireAdmin(): Promise<{ userId: number; username: string }> {
  const admin = await currentAdmin();
  if (!admin) throw new UserError("Silakan login");
  return admin;
}

export async function startSession(user: { id: number; username: string }) {
  const session = await getSession();
  session.userId = user.id;
  session.username = user.username;
  await session.save();
}

export async function endSession() {
  const session = await getSession();
  session.destroy();
}
