import { OrderForm } from "@/components/OrderForm";
import { requireAdmin } from "@/server/auth";
import { requestDb } from "@/server/request-db";
import { listMenusForPublic } from "@/server/menus";
import { submitManualOrder } from "./actions";

export const metadata = { title: "Pesanan baru — YANBENJO" };

export default async function ManualOrderPage() {
  await requireAdmin();
  const menus = await listMenusForPublic(await requestDb());
  return (
    <div className="max-w-xl">
      <h1 className="px-4 pt-4 text-2xl font-extrabold tracking-tight">Pesanan baru dari kasir</h1>
      <OrderForm menus={menus} mode="kasir" initialServiceType={null} action={submitManualOrder} />
    </div>
  );
}
