import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import type { PoolConfig } from "pg";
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

/**
 * Konfigurasi pool PostgreSQL (driver `pg`) untuk produksi di Vercel + Supabase pooler.
 * Batas waktu memastikan query tidak pernah menggantung sampai fungsi Vercel habis waktu (300 dtk):
 * koneksi menganggur ditutup cepat agar tidak "basi" saat server dibekukan.
 */
export function pgPoolConfig(url: string): PoolConfig {
  const parsed = new URL(url);
  const sslmode = parsed.searchParams.get("sslmode");
  parsed.searchParams.delete("sslmode");
  return {
    connectionString: sslmode ? parsed.toString() : url,
    // pg baru memperlakukan sslmode=require sebagai verifikasi sertifikat ketat; pooler Supabase memakai CA sendiri.
    ...(sslmode && sslmode !== "disable" ? { ssl: { rejectUnauthorized: false } } : {}),
    max: 5,
    idleTimeoutMillis: 5_000,
    connectionTimeoutMillis: 10_000,
    query_timeout: 15_000,
    keepAlive: true,
  };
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
  const { Pool } = await import("pg");
  const { drizzle } = await import("drizzle-orm/node-postgres");
  const pool = new Pool(pgPoolConfig(url));
  // Koneksi rusak/terputus di pool tidak boleh menjatuhkan server; pool membuat koneksi baru.
  pool.on("error", (err) => console.error("[db] koneksi pool error:", err.message));
  // Vercel Fluid compute: tutup koneksi menganggur sebelum server dibekukan.
  const { attachDatabasePool } = await import("@vercel/functions");
  attachDatabasePool(pool);
  return drizzle(pool, { schema }) as unknown as Db;
}

/** Koneksi database bersama untuk aplikasi. */
export function getDb(): Promise<Db> {
  // Disimpan di globalThis agar hot reload saat dev tidak membuka banyak koneksi.
  const g = globalThis as unknown as { __kasirDb?: Promise<Db> };
  if (!g.__kasirDb) g.__kasirDb = connect();
  return g.__kasirDb;
}
