import { describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { createTestDb } from "./test-db";
import { ingredients, settings } from "./schema";

describe("schema database", () => {
  it("settings punya nilai default YANBENJO dan kertas 58 mm", async () => {
    const db = await createTestDb();
    await db.insert(settings).values({ id: 1 });
    const [row] = await db.select().from(settings).where(eq(settings.id, 1));
    expect(row.shopName).toBe("YANBENJO");
    expect(row.paperWidth).toBe(58);
    expect(row.autoPrint).toBe(true);
  });

  it("kolom numeric terbaca kembali sebagai number", async () => {
    const db = await createTestDb();
    await db.insert(ingredients).values({
      name: "Minyak",
      unit: "liter",
      stock: 1.5,
      pricePerUnit: 18000,
      lowStockThreshold: 1,
    });
    const [row] = await db.select().from(ingredients);
    expect(row.stock).toBe(1.5);
    expect(row.legacyMarginPercent).toBe(10);
  });
});
