import { isPgliteUrl, pgliteDir } from "../src/db/client";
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
    const { default: postgres } = await import("postgres");
    const { drizzle } = await import("drizzle-orm/postgres-js");
    const { migrate } = await import("drizzle-orm/postgres-js/migrator");
    const client = postgres(url, { max: 1 });
    await migrate(drizzle(client, { schema }), { migrationsFolder: "drizzle" });
    await client.end();
  }
  console.log("Migrasi database selesai.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
