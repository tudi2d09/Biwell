import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import * as schema from "./schema";
import type { Db } from "./client";

let template: Promise<PGlite> | undefined;
const open = new Set<PGlite>();

async function migratedTemplate(): Promise<PGlite> {
  const client = new PGlite();
  await migrate(drizzle(client, { schema }), {
    migrationsFolder: path.resolve(__dirname, "../../drizzle"),
  });
  return client;
}

/** Database PGlite baru di memori, sudah dimigrasi (disalin dari template). Khusus tes. */
export async function createTestDb(): Promise<Db> {
  template ??= migratedTemplate();
  const client = (await (await template).clone()) as PGlite;
  open.add(client);
  return drizzle(client, { schema }) as unknown as Db;
}

/** Tutup semua database tes yang dibuka (dipanggil setelah setiap tes). */
export async function closeTestDbs(): Promise<void> {
  const clients = [...open];
  open.clear();
  await Promise.all(clients.map((c) => c.close().catch(() => undefined)));
}
