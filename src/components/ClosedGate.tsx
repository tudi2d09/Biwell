import { requestDb } from "@/server/request-db";
import { getSettings, getShopStatus } from "@/server/settings";
import { ClosedScreen } from "./ClosedScreen";

/** Tampilkan isi halaman bila toko buka (jadwal/tombol manual); bila tutup, tampilkan layar tutup. */
export async function ClosedGate({ children }: { children: React.ReactNode }) {
  const db = await requestDb();
  const status = await getShopStatus(db, new Date());
  if (status.isOpen) return children;
  const s = await getSettings(db);
  return <ClosedScreen message={status.message ?? ""} shopName={s.shopName} opensAt={status.nextChange} />;
}
