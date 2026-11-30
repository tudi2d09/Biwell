/** Cara pembeli menerima pesanan. Dipakai di server dan klien (tanpa impor database). */
export type ServiceType = "PICKUP" | "DELIVERY";

export const SERVICE_LABEL: Record<ServiceType, string> = { PICKUP: "Ambil di toko", DELIVERY: "Diantar" };

export function serviceLabel(t: ServiceType): string {
  return SERVICE_LABEL[t] ?? t;
}
