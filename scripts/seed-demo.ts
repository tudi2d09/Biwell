import { getDb } from "../src/db/client";
import type { Unit } from "../src/db/schema";
import { createIngredient, listIngredients } from "../src/server/ingredients";
import { listProducts, updateProduct } from "../src/server/product";
import { getSettings } from "../src/server/settings";

// Data CONTOH untuk mencoba aplikasi (harga dan resep karangan, ganti dengan milikmu).
// Aman dijalankan ulang: bahan yang sudah ada dilewati; resep produk hanya diisi bila masih kosong.
const BAHAN: Array<{ name: string; unit: Unit; stock: number; purchasePrice: number; purchaseQty: number; lowStockThreshold: number }> = [
  { name: "Jahe merah", unit: "gram", stock: 5000, purchasePrice: 40000, purchaseQty: 1000, lowStockThreshold: 1000 },
  { name: "Lemon", unit: "gram", stock: 2000, purchasePrice: 30000, purchaseQty: 1000, lowStockThreshold: 500 },
  { name: "Kunyit", unit: "gram", stock: 1000, purchasePrice: 25000, purchaseQty: 1000, lowStockThreshold: 200 },
  { name: "Madu", unit: "ml", stock: 2000, purchasePrice: 120000, purchaseQty: 1000, lowStockThreshold: 300 },
  { name: "Botol 100 ml + tutup", unit: "pcs", stock: 300, purchasePrice: 150000, purchaseQty: 100, lowStockThreshold: 60 },
  { name: "Label", unit: "pcs", stock: 300, purchasePrice: 30000, purchaseQty: 100, lowStockThreshold: 60 },
];

const RESEP: Array<[string, number]> = [
  ["Jahe merah", 1000],
  ["Lemon", 500],
  ["Kunyit", 200],
  ["Madu", 300],
  ["Botol 100 ml + tutup", 30],
  ["Label", 30],
];

async function main() {
  const db = await getDb();
  await getSettings(db);
  const existing = new Set((await listIngredients(db)).map((i) => i.name));
  for (const b of BAHAN) {
    if (!existing.has(b.name)) await createIngredient(db, b);
  }
  const ids = new Map((await listIngredients(db)).map((i) => [i.name, i.id]));
  // Resep contoh hanya untuk botol 100 ml.
  const product = (await listProducts(db)).find((p) => p.sizeMl === 100)!;
  if (product.cost.lines.length === 0) {
    await updateProduct(db, product.id, {
      name: product.name,
      description: "Jahe merah, lemon, kunyit, dan madu. 100 ml, diminum sekali teguk.",
      imageId: product.imageId,
      active: true,
      price: 15000,
      batchYield: 30,
      lowStockThreshold: 10,
      composition: RESEP.map(([name, quantity]) => ({ ingredientId: ids.get(name)!, quantity })),
    });
  }
  console.log("Data contoh siap.");
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
