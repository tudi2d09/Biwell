import { BottleStock } from "@/components/warung/BottleStock";
import { ProductForm } from "@/components/warung/ProductForm";
import { requireAdmin } from "@/server/auth";
import { requestDb } from "@/server/request-db";
import { imageUrl } from "@/server/images";
import { listIngredients } from "@/server/ingredients";
import { getProduct, listProductions } from "@/server/product";

export const metadata = { title: "Harga Produk — Biwell Shot" };

export default async function ProductPage() {
  await requireAdmin();
  const db = await requestDb();
  const [product, ingredients, history] = await Promise.all([getProduct(db), listIngredients(db), listProductions(db)]);
  return (
    <div className="toko-isi grid gap-6">
      <div>
        <h1>Harga produk</h1>
        <p className="mt-2 text-kulit-muda">Hitung HPP per botol dari resep, lalu tentukan harga jual.</p>
      </div>
      <BottleStock
        stock={product.stock}
        isLow={product.isLow}
        lowStockThreshold={product.lowStockThreshold}
        batchYield={product.batchYield}
        batchCost={product.cost.batchCost}
        hasRecipe={product.cost.lines.length > 0}
        history={history}
      />
      <ProductForm
        ingredients={ingredients.map(({ id, name, unit, pricePerUnit }) => ({ id, name, unit, pricePerUnit }))}
        initial={{
          name: product.name,
          description: product.description,
          imageId: product.imageId,
          imageUrl: imageUrl(product.imageId),
          active: product.active,
          price: product.price,
          batchYield: product.batchYield,
          lowStockThreshold: product.lowStockThreshold,
          composition: product.cost.lines.map((l) => ({ ingredientId: l.ingredientId, quantity: l.quantity })),
        }}
      />
    </div>
  );
}
