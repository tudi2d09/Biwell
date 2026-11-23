import { requestDb } from "@/server/request-db";
import { getSettings } from "@/server/settings";
import { closedMessage } from "@/lib/shop-status";
import { ClosedScreen } from "./ClosedScreen";

/** Tampilkan isi halaman bila warung buka; bila tutup, tampilkan layar tutup. */
export async function ClosedGate({ children }: { children: React.ReactNode }) {
  const s = await getSettings(await requestDb());
  if (s.isOpen) return children;
  return <ClosedScreen message={closedMessage(s.closedAt, new Date())} shopName={s.shopName} />;
}
