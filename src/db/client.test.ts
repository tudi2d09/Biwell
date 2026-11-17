import { describe, expect, it } from "vitest";
import { resolveDbTarget } from "./client";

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
