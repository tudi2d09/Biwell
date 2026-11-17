import { getDb } from "../src/db/client";
import type { Unit } from "../src/db/schema";
import { createIngredient, listIngredients } from "../src/server/ingredients";
import { createMenu, listMenusForAdmin } from "../src/server/menus";
import { getSettings } from "../src/server/settings";

// Data contoh untuk mencoba aplikasi. Aman dijalankan ulang: yang sudah ada dilewati.
const BAHAN: Array<{ name: string; unit: Unit; stock: number; pricePerUnit: number; lowStockThreshold: number }> = [
  { name: "Nasi", unit: "gram", stock: 20000, pricePerUnit: 12, lowStockThreshold: 3000 },
  { name: "Ayam", unit: "gram", stock: 8000, pricePerUnit: 60, lowStockThreshold: 2000 },
  { name: "Telur", unit: "butir", stock: 60, pricePerUnit: 2200, lowStockThreshold: 15 },
  { name: "Tempe", unit: "gram", stock: 3000, pricePerUnit: 14, lowStockThreshold: 500 },
  { name: "Minyak goreng", unit: "ml", stock: 5000, pricePerUnit: 18, lowStockThreshold: 1000 },
  { name: "Sambal", unit: "gram", stock: 2000, pricePerUnit: 30, lowStockThreshold: 300 },
  { name: "Teh", unit: "pcs", stock: 100, pricePerUnit: 1500, lowStockThreshold: 20 },
  { name: "Gula", unit: "gram", stock: 3000, pricePerUnit: 16, lowStockThreshold: 500 },
];

const MENU: Array<{ name: string; category: string; composition: Array<[string, number]> }> = [
  { name: "Nasi Ayam Goreng", category: "Makanan", composition: [["Nasi", 250], ["Ayam", 200], ["Minyak goreng", 30], ["Sambal", 20]] },
  { name: "Nasi Telur Balado", category: "Makanan", composition: [["Nasi", 250], ["Telur", 2], ["Minyak goreng", 20], ["Sambal", 30]] },
  { name: "Nasi Tempe Penyet", category: "Makanan", composition: [["Nasi", 250], ["Tempe", 120], ["Minyak goreng", 25], ["Sambal", 30]] },
  { name: "Es Teh Manis", category: "Minuman", composition: [["Teh", 1], ["Gula", 25]] },
];

async function main() {
  const db = await getDb();
  await getSettings(db);
  const existing = new Set((await listIngredients(db)).map((i) => i.name));
  for (const b of BAHAN) {
    if (!existing.has(b.name)) await createIngredient(db, { ...b, marginPercent: 10 });
  }
  const ids = new Map((await listIngredients(db)).map((i) => [i.name, i.id]));
  const menus = new Set((await listMenusForAdmin(db)).map((m) => m.name));
  for (const m of MENU) {
    if (menus.has(m.name)) continue;
    await createMenu(db, {
      name: m.name,
      category: m.category,
      imageId: null,
      active: true,
      composition: m.composition.map(([name, quantity]) => ({ ingredientId: ids.get(name)!, quantity })),
    });
  }
  console.log("Data contoh siap.");
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
