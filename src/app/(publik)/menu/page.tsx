import { Suspense } from "react";
import { redirect } from "next/navigation";
import { OrderForm } from "@/components/OrderForm";
import { requestDb } from "@/server/request-db";
import { listMenusForPublic } from "@/server/menus";
import { submitOrder } from "./actions";
import { ClosedGate } from "@/components/ClosedGate";

async function MenuLoader({ searchParams }: { searchParams: PageProps<"/menu">["searchParams"] }) {
  const { tipe } = await searchParams;
  if (tipe !== "DINE_IN" && tipe !== "TAKEAWAY") redirect("/");
  const menus = await listMenusForPublic(await requestDb());
  return <OrderForm menus={menus} mode="pembeli" initialServiceType={tipe} action={submitOrder} />;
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
