import Link from "next/link";
import { OrderForm } from "@/components/OrderForm";
import { requireAdmin } from "@/server/auth";
import { requestDb } from "@/server/request-db";
import { listPublicProducts } from "@/server/product";
import { sizeLabel } from "@/lib/sizes";
import { submitManualOrder } from "./actions";

export const metadata = { title: "Pesanan baru — Biwell Shot" };

export default async function ManualOrderPage() {
  await requireAdmin();
  const all = await listPublicProducts(await requestDb());
  const products = all.filter((p) => p.price > 0);
  const unpriced = all.filter((p) => p.price <= 0).map((p) => sizeLabel(p.sizeMl));
  return (
    <div className="toko-isi max-w-5xl">
      <h1 className="mb-5 md:mb-8">Pesanan baru</h1>
      {products.length > 0 && <OrderForm products={products} action={submitManualOrder} />}
      {unpriced.length > 0 && (
        <p className="mt-6 max-w-prose text-kulit-muda">
          Belum bisa dijual karena harganya belum diatur: {unpriced.join(", ")}. Atur di{" "}
          <Link href="/toko/produk" className="tautan">
            Harga produk
          </Link>
          .
        </p>
      )}
    </div>
  );
}
