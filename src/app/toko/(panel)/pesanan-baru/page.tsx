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
    <div className="max-w-xl">
      <h1 className="px-4 pt-4 text-2xl font-extrabold tracking-tight">Pesanan baru di toko</h1>
      <OrderForm product={product} mode="kasir" action={submitManualOrder} />
    </div>
  );
}
