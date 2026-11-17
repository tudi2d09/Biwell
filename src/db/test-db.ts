import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import * as schema from "./schema";
import type { Db } from "./client";

let template: Promise<PGlite> | undefined;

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
  return drizzle(client, { schema }) as unknown as Db;
}
