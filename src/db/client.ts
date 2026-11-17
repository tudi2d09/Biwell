import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "./schema";

// Tipe bersama untuk PGlite (dev/tes) dan Postgres (produksi).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Db = PgDatabase<PgQueryResultHKT, typeof schema, any>;

export type DbTarget = { kind: "pglite"; dir: string } | { kind: "postgres"; url: string };

/** Tentukan database dari DATABASE_URL. Di produksi DATABASE_URL wajib diisi. */
export function resolveDbTarget(url: string, nodeEnv: string | undefined): DbTarget {
  if (url === "" && nodeEnv === "production") {
    throw new Error("DATABASE_URL wajib diisi di produksi (URL PostgreSQL)");
  }
  if (isPgliteUrl(url)) return { kind: "pglite", dir: url.startsWith("pglite:") ? url.slice("pglite:".length) : ".data/pglite" };
  return { kind: "postgres", url };
}

export function isPgliteUrl(url: string): boolean {
  return url === "" || url.startsWith("pglite:");
}

/** Folder data PGlite; folder induknya dibuat bila belum ada. */
export async function pgliteDir(url: string): Promise<string> {
  const dir = url.startsWith("pglite:") ? url.slice("pglite:".length) : ".data/pglite";
  const { mkdirSync } = await import("node:fs");
  const { dirname } = await import("node:path");
  mkdirSync(dirname(dir), { recursive: true });
  return dir;
}

async function connect(): Promise<Db> {
  const url = process.env.DATABASE_URL ?? "";
  resolveDbTarget(url, process.env.NODE_ENV);
  if (isPgliteUrl(url)) {
    const { PGlite } = await import("@electric-sql/pglite");
    const { drizzle } = await import("drizzle-orm/pglite");
    return drizzle(new PGlite(await pgliteDir(url)), { schema }) as unknown as Db;
  }
  const { default: postgres } = await import("postgres");
  const { drizzle } = await import("drizzle-orm/postgres-js");
  return drizzle(postgres(url, { max: 5, prepare: false }), { schema }) as unknown as Db;
}

/** Koneksi database bersama untuk aplikasi. */
export function getDb(): Promise<Db> {
  // Disimpan di globalThis agar hot reload saat dev tidak membuka banyak koneksi.
  const g = globalThis as unknown as { __kasirDb?: Promise<Db> };
  if (!g.__kasirDb) g.__kasirDb = connect();
  return g.__kasirDb;
}
