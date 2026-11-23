import { OrderBoard } from "@/components/warung/OrderBoard";
import { ShopToggle } from "@/components/warung/ShopToggle";
import { requireAdmin } from "@/server/auth";
import { requestDb } from "@/server/request-db";
import { listOrdersForAdmin } from "@/server/orders";
import { getSettings } from "@/server/settings";
import { wibDate } from "@/lib/dates";

export const metadata = { title: "Pesanan — YANBENJO" };

export default async function OrdersPage() {
  await requireAdmin();
  const db = await requestDb();
  const date = wibDate(new Date());
  const [orders, s] = await Promise.all([listOrdersForAdmin(db, { date }), getSettings(db)]);
  return (
    <>
      <div className="px-4 pt-4">
        <ShopToggle initialOpen={s.isOpen} />
      </div>
      <OrderBoard
        initial={orders}
        date={date}
        settings={{ shopName: s.shopName, paperWidth: s.paperWidth === 80 ? 80 : 58, autoPrint: s.autoPrint }}
      />
    </>
  );
}
