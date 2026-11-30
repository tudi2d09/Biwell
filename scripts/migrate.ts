import { isPgliteUrl, pgliteDir, pgPoolConfig } from "../src/db/client";
import * as schema from "../src/db/schema";

async function main() {
  const url = process.env.DATABASE_URL ?? "";
  if (isPgliteUrl(url)) {
    const { PGlite } = await import("@electric-sql/pglite");
    const { drizzle } = await import("drizzle-orm/pglite");
    const { migrate } = await import("drizzle-orm/pglite/migrator");
    const client = new PGlite(await pgliteDir(url));
    await migrate(drizzle(client, { schema }), { migrationsFolder: "drizzle" });
    await client.close();
  } else {
    const { Pool } = await import("pg");
    const { drizzle } = await import("drizzle-orm/node-postgres");
    const { migrate } = await import("drizzle-orm/node-postgres/migrator");
    const pool = new Pool({ ...pgPoolConfig(url), max: 1, query_timeout: 120_000 });
    await migrate(drizzle(pool, { schema }), { migrationsFolder: "drizzle" });
    await pool.end();
  }
  console.log("Migrasi database selesai.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
