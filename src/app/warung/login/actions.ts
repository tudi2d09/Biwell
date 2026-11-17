"use server";

import { redirect } from "next/navigation";
import { getDb } from "@/db/client";
import { startSession } from "@/server/auth";
import { verifyCredentials } from "@/server/users";

export async function login(_prev: { error?: string }, fd: FormData): Promise<{ error?: string }> {
  const user = await verifyCredentials(await getDb(), String(fd.get("username") ?? ""), String(fd.get("password") ?? ""));
  if (!user) return { error: "Username atau password salah" };
  await startSession(user);
  redirect("/warung");
}
