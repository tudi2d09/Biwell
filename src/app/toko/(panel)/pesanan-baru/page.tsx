import { OrderForm } from "@/components/OrderForm";
import { requireAdmin } from "@/server/auth";
import { requestDb } from "@/server/request-db";
import { getPublicProduct } from "@/server/product";
import { submitManualOrder } from "./actions";

export const metadata = { title: "Pesanan baru — Biwell Shot" };

export default async function ManualOrderPage() {
  await requireAdmin();
  const product = await getPublicProduct(await requestDb());
  return (
    <div className="toko-isi max-w-5xl">
      <h1 className="mb-5 md:mb-8">Pesanan baru</h1>
      <OrderForm product={product} action={submitManualOrder} />
    </div>
  );
}
