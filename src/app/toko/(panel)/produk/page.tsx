import Link from "next/link";
import { BottleStock } from "@/components/warung/BottleStock";
import { ProductForm } from "@/components/warung/ProductForm";
import { requireAdmin } from "@/server/auth";
import { requestDb } from "@/server/request-db";
import { imageUrl } from "@/server/images";
import { listIngredients } from "@/server/ingredients";
import { listProducts, listProductions } from "@/server/product";
import { formatRupiah } from "@/lib/money";
import { sizeLabel } from "@/lib/sizes";

export const metadata = { title: "Harga Produk — Biwell Shot" };

export default async function ProductPage({ searchParams }: PageProps<"/toko/produk">) {
  await requireAdmin();
  const { ukuran } = await searchParams;
  const db = await requestDb();
  const [products, ingredients] = await Promise.all([listProducts(db), listIngredients(db)]);
  // Tanpa pilihan, buka ukuran pertama yang sudah dijual.
  const product = products.find((p) => String(p.sizeMl) === ukuran) ?? products.find((p) => p.price > 0) ?? products[0];
  const history = await listProductions(db, product.id);
  return (
    <div className="toko-isi grid gap-6">
      <div>
        <h1>Harga produk</h1>
        <p className="mt-2 text-kulit-muda">Tiap ukuran punya resep, harga jual, dan stok sendiri.</p>
      </div>
      <nav aria-label="Ukuran botol" className="grid grid-cols-3 gap-2 sm:max-w-xl">
        {products.map((p) => (
          <Link
            key={p.id}
            href={`/toko/produk?ukuran=${p.sizeMl}`}
            aria-current={p.id === product.id ? "page" : undefined}
            className="rounded-2xl px-3 py-2.5 leading-tight ring-1 ring-kulit/20 transition-colors duration-200 aria-[current=page]:bg-lemon aria-[current=page]:ring-jeruk-tua/40"
          >
            <span className="block text-lg font-semibold">{sizeLabel(p.sizeMl)}</span>
            <span className="block text-[0.9375rem] tabular-nums text-kulit-muda">{p.price > 0 ? formatRupiah(p.price) : "Belum ada harga"}</span>
            <span className="block text-[0.9375rem] tabular-nums text-kulit-muda">Stok {p.stock}</span>
          </Link>
        ))}
      </nav>
      {product.price <= 0 && <p className="kabar kabar-ingat">Botol {sizeLabel(product.sizeMl)} belum dijual. Isi harga jualnya di bawah, lalu catat stoknya.</p>}
      {/* key: isian dimulai baru saat pindah ukuran, tidak terbawa dari ukuran sebelumnya. */}
      <BottleStock
        key={`stok-${product.id}`}
        productId={product.id}
        sizeMl={product.sizeMl}
        stock={product.stock}
        isLow={product.isLow}
        lowStockThreshold={product.lowStockThreshold}
        batchYield={product.batchYield}
        batchCost={product.cost.batchCost}
        hasRecipe={product.cost.lines.length > 0}
        history={history}
      />
      <ProductForm
        key={product.id}
        ingredients={ingredients.map(({ id, name, unit, pricePerUnit }) => ({ id, name, unit, pricePerUnit }))}
        initial={{
          id: product.id,
          sizeMl: product.sizeMl,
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
