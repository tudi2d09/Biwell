"use server";

import { redirect } from "next/navigation";
import { getDb } from "@/db/client";
import { startSession } from "@/server/auth";
import { UserError } from "@/server/errors";
import { createFirstUser, verifyCredentials } from "@/server/users";

export async function login(_prev: { error?: string }, fd: FormData): Promise<{ error?: string }> {
  const user = await verifyCredentials(await getDb(), String(fd.get("username") ?? ""), String(fd.get("password") ?? ""));
  if (!user) return { error: "Username atau password salah" };
  await startSession(user);
  redirect("/toko");
}

/** Aplikasi baru tanpa akun: buat akun pemilik pertama lalu langsung masuk. */
export async function setupOwner(_prev: { error?: string }, fd: FormData): Promise<{ error?: string }> {
  const password = String(fd.get("password") ?? "");
  if (password !== String(fd.get("password2") ?? "")) return { error: "Kedua password tidak sama" };
  try {
    const user = await createFirstUser(await getDb(), String(fd.get("username") ?? ""), password);
    await startSession(user);
  } catch (err) {
    if (err instanceof UserError) return { error: err.message };
    console.error(err);
    return { error: "Akun gagal dibuat. Coba lagi." };
  }
  redirect("/toko");
}
