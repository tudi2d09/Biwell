import { describe, expect, it } from "vitest";
import { pgPoolConfig, resolveDbTarget } from "./client";

describe("resolveDbTarget", () => {
  it("dev tanpa DATABASE_URL memakai PGlite", () => {
    expect(resolveDbTarget("", "development")).toEqual({ kind: "pglite", dir: ".data/pglite" });
  });
  it("pglite:<folder> memakai folder itu", () => {
    expect(resolveDbTarget("pglite:.data/x", "development")).toEqual({ kind: "pglite", dir: ".data/x" });
  });
  it("URL postgres memakai Postgres", () => {
    expect(resolveDbTarget("postgres://u:p@h/db", "production")).toEqual({ kind: "postgres", url: "postgres://u:p@h/db" });
  });
  it("produksi tanpa DATABASE_URL ditolak", () => {
    expect(() => resolveDbTarget("", "production")).toThrow("DATABASE_URL");
  });
});

describe("pgPoolConfig", () => {
  const url = "postgresql://postgres.abc:rahasia@aws-1-ap-south-1.pooler.supabase.com:6543/postgres";

  it("memberi batas waktu agar query tidak pernah menggantung", () => {
    const c = pgPoolConfig(url);
    expect(c.connectionTimeoutMillis).toBe(10_000);
    expect(c.query_timeout).toBe(15_000);
    expect(c.idleTimeoutMillis).toBe(5_000);
    expect(c.keepAlive).toBe(true);
    expect(c.max).toBe(5);
  });

  it("URL tanpa sslmode dipakai apa adanya", () => {
    const c = pgPoolConfig(url);
    expect(c.connectionString).toBe(url);
    expect(c.ssl).toBeUndefined();
  });

  it("sslmode=require tetap memakai SSL tanpa pemeriksaan sertifikat ketat", () => {
    const c = pgPoolConfig(`${url}?sslmode=require`);
    expect(c.connectionString).toBe(url);
    expect(c.ssl).toEqual({ rejectUnauthorized: false });
  });
});
