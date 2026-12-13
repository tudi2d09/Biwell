import { Suspense } from "react";
import { ClosedGate } from "@/components/ClosedGate";
import { BuyerOrderForm } from "@/components/pembeli/BuyerOrderForm";
import { LoadingBottle } from "@/components/pembeli/LoadingBottle";
import { SoldOut } from "@/components/pembeli/SoldOut";
import { requestDb } from "@/server/request-db";
import { getPublicProduct } from "@/server/product";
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
  const [product, s] = await Promise.all([getPublicProduct(db), getSettings(db)]);
  if (!product.available) return <SoldOut product={product} />;
  return <BuyerOrderForm product={product} shopHasWhatsapp={!!s.whatsappNumber} action={submitOrder} />;
}
