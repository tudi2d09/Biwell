import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";

const dir = path.resolve(__dirname, "../../drizzle");

function statements(file: string): string[] {
  return readFileSync(path.join(dir, file), "utf8")
    .split("--> statement-breakpoint")
    .map((s) => s.trim())
    .filter(Boolean);
}

async function run(db: PGlite, file: string) {
  for (const sql of statements(file)) await db.exec(sql);
}

describe("migrasi 0001: margin pindah dari bahan ke menu", () => {
  it("margin menu lama diisi agar harga jual tidak berubah", async () => {
    const db = new PGlite();
    await run(db, "0000_init.sql");
    // Data versi lama: margin per bahan. Ayam 300 g × Rp60 (+33%), Nasi 500 g × Rp12 (+10%).
    await db.exec(`
      INSERT INTO ingredients (id, name, unit, stock, price_per_unit, margin_percent, low_stock_threshold)
        VALUES (1, 'Ayam', 'gram', 1000, 60, 33, 0), (2, 'Nasi', 'gram', 1000, 12, 10, 0);
      INSERT INTO menus (id, name) VALUES (1, 'Nasi Ayam'), (2, 'Tanpa bahan');
      INSERT INTO menu_ingredients (menu_id, ingredient_id, quantity) VALUES (1, 1, 300), (1, 2, 500);
    `);
    await run(db, "0001_margin_menu.sql");

    const { rows } = await db.query<{ id: number; margin_percent: string }>("SELECT id, margin_percent FROM menus ORDER BY id");
    // Harga lama: 300×60×1.33 + 500×12×1.10 = 23.940 + 6.600 = 30.540; HPP = 24.000 → margin 27,25%.
    expect(Number(rows[0].margin_percent)).toBe(27.25);
    expect(24000 * (1 + Number(rows[0].margin_percent) / 100)).toBeCloseTo(30540, 6);
    // Menu tanpa bahan memakai margin bawaan 10%.
    expect(Number(rows[1].margin_percent)).toBe(10);
    await db.close();
  });
});
