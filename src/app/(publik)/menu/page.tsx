import { Suspense } from "react";
import { redirect } from "next/navigation";
import { OrderForm } from "@/components/OrderForm";
import { requestDb } from "@/server/request-db";
import { listMenusForPublic } from "@/server/menus";
import { getSettings } from "@/server/settings";
import { submitOrder } from "./actions";
import { ClosedGate } from "@/components/ClosedGate";

async function MenuLoader({ searchParams }: { searchParams: PageProps<"/menu">["searchParams"] }) {
  const { tipe } = await searchParams;
  if (tipe !== "DINE_IN" && tipe !== "TAKEAWAY" && tipe !== "WA") redirect("/");
  const db = await requestDb();
  const viaWhatsapp = tipe === "WA";
  // Pesan lewat WhatsApp hanya bila warung sudah mengisi nomor WhatsApp.
  if (viaWhatsapp && !(await getSettings(db)).whatsappNumber) redirect("/");
  const menus = await listMenusForPublic(db);
  return (
    <OrderForm
      menus={menus}
      mode="pembeli"
      initialServiceType={viaWhatsapp ? "TAKEAWAY" : tipe}
      viaWhatsapp={viaWhatsapp}
      action={submitOrder}
    />
  );
}

export default function MenuPage(props: PageProps<"/menu">) {
  return (
    <Suspense fallback={<p className="px-4 py-10 text-abu">Memuat menu…</p>}>
      <ClosedGate>
        <MenuLoader searchParams={props.searchParams} />
      </ClosedGate>
    </Suspense>
  );
}
