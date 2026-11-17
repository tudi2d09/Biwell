import "server-only";
import { connection } from "next/server";
import { getDb, type Db } from "@/db/client";

/** Database untuk halaman/route: menandai render sebagai per-request lalu memberi koneksi. */
export async function requestDb(): Promise<Db> {
  await connection();
  return getDb();
}
