import { Suspense } from "react";
import { ClosedGate } from "@/components/ClosedGate";
import { OrderForm } from "@/components/OrderForm";
import { requestDb } from "@/server/request-db";
import { getPublicProduct } from "@/server/product";
import { getSettings } from "@/server/settings";
import { submitOrder } from "./actions";

export default function Beranda() {
  return (
    <Suspense fallback={<p className="px-4 py-10 text-abu">Memuat…</p>}>
      <ClosedGate>
        <Order />
      </ClosedGate>
    </Suspense>
  );
}

async function Order() {
  const db = await requestDb();
  const [product, s] = await Promise.all([getPublicProduct(db), getSettings(db)]);
  return (
    <>
      <div className="px-4 pt-6">
        <h1 className="text-3xl font-extrabold leading-tight tracking-tight">Pesan ginger shot</h1>
        <p className="mt-1 text-abu">Pilih jumlah botol, ambil di toko atau kami antar. Bayar Cash atau QRIS.</p>
      </div>
      <OrderForm product={product} mode="pembeli" shopHasWhatsapp={!!s.whatsappNumber} action={submitOrder} />
    </>
  );
}
