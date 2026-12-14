import { readFileSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { afterEach, describe, expect, it } from "vitest";

const sql = (file: string) => readFileSync(path.resolve(__dirname, "../../drizzle", file), "utf8").replaceAll("--> statement-breakpoint", "");
let client: PGlite;
afterEach(() => client.close());

async function migrated(names: string[]) {
  client = new PGlite();
  await client.exec(sql("0000_init.sql"));
  for (const name of names) await client.query("insert into menus (name, price, stock) values ($1, 10000, 101)", [name]);
  await client.exec(sql("0001_ukuran_botol.sql"));
  return (await client.query("select id, name, size_ml, stock from menus order by id")).rows;
}

describe("migrasi ukuran botol", () => {
  it("produk yang sudah dijual menjadi 100 ml dengan stok utuh, duplikat kosong menjadi 60 ml", async () => {
    expect(await migrated(["Biwell Ginger Shot  100ml", "Biwell Ginger Shot 65 ml"])).toEqual([
      { id: 1, name: "Biwell Ginger Shot  100ml", size_ml: 100, stock: 101 },
      { id: 2, name: "Biwell Ginger Shot 60 ml", size_ml: 60, stock: 101 },
    ]);
  });

  it("nama bawaan lama (65 ml) ikut menjadi 100 ml", async () => {
    expect(await migrated(["Biwell Ginger Shot 65 ml"])).toEqual([{ id: 1, name: "Biwell Ginger Shot 100 ml", size_ml: 100, stock: 101 }]);
  });

  it("database kosong tetap bisa dimigrasi", async () => {
    expect(await migrated([])).toEqual([]);
  });
});
