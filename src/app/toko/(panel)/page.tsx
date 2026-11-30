import { OrderBoard } from "@/components/warung/OrderBoard";
import { ShopToggle } from "@/components/warung/ShopToggle";
import { requireAdmin } from "@/server/auth";
import { requestDb } from "@/server/request-db";
import { listOrdersForAdmin } from "@/server/orders";
import { getSettings, getShopStatus } from "@/server/settings";
import { describeWhen } from "@/lib/dates";
import { wibDate } from "@/lib/dates";

export const metadata = { title: "Pesanan — Biwell Shot" };

export default async function OrdersPage() {
  await requireAdmin();
  const db = await requestDb();
  const date = wibDate(new Date());
  const now = new Date();
  const [orders, s, status] = await Promise.all([listOrdersForAdmin(db, { date }), getSettings(db), getShopStatus(db, now)]);
  return (
    <>
      <div className="px-4 pt-4">
        <ShopToggle
          key={`${status.isOpen}-${status.nextChange?.toISOString() ?? ""}-${status.manualOverride}`}
          initialOpen={status.isOpen}
          schedule={
            s.scheduleEnabled
              ? {
                  openTime: s.openTime,
                  closeTime: s.closeTime,
                  manualOverride: status.manualOverride,
                  nextChangeText: status.nextChange ? describeWhen(status.nextChange, now) : null,
                }
              : null
          }
        />
      </div>
      <OrderBoard
        initial={orders}
        date={date}
        settings={{ shopName: s.shopName, paperWidth: s.paperWidth === 80 ? 80 : 58, autoPrint: s.autoPrint }}
      />
    </>
  );
}
