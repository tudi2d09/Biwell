import { Suspense } from "react";
import { ClosedGate } from "@/components/ClosedGate";
import { BuyerOrderForm } from "@/components/pembeli/BuyerOrderForm";
import { LoadingBottle } from "@/components/LoadingBottle";
import { SoldOut } from "@/components/pembeli/SoldOut";
import { requestDb } from "@/server/request-db";
import { listPublicProducts } from "@/server/product";
import { getSettings } from "@/server/settings";
import { submitOrder } from "./actions";

export default function Beranda() {
  return (
    <Suspense fallback={<LoadingBottle label="Menyiapkan halaman pesan…" />}>
      <ClosedGate>
        <Order />
      </ClosedGate>
    </Suspense>
  );
}

async function Order() {
  const db = await requestDb();
  const [all, s] = await Promise.all([listPublicProducts(db), getSettings(db)]);
  const products = all.filter((p) => p.onSale);
  if (!products.some((p) => p.available)) return <SoldOut products={all} />;
  return <BuyerOrderForm products={products} shopHasWhatsapp={!!s.whatsappNumber} action={submitOrder} />;
}
