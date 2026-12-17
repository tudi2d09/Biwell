import { formatRupiah } from "./money";
import { serviceLabel, type ServiceType } from "./service";

export const INVALID_WA_NUMBER = "Nomor WhatsApp tidak valid. Contoh: 0812 3456 7890";

/**
 * Ubah nomor yang ditulis bebas (08…, +62…, 62…, 8…) menjadi format WhatsApp internasional (62…).
 * Kosong → null. Tidak valid → Error dengan pesan INVALID_WA_NUMBER.
 */
export function normalizeWaNumber(input: string | null | undefined): string | null {
  const raw = (input ?? "").trim();
  if (raw === "") return null;
  if (!/^[+\d\s().-]+$/.test(raw)) throw new Error(INVALID_WA_NUMBER);
  let digits = raw.replace(/\D/g, "");
  if (digits.startsWith("0")) digits = `62${digits.slice(1)}`;
  else if (digits.startsWith("8")) digits = `62${digits}`;
  if (digits.length < 10 || digits.length > 15) throw new Error(INVALID_WA_NUMBER);
  return digits;
}

/** Link resmi click-to-chat WhatsApp dengan pesan yang sudah terisi. */
export function waLink(number: string, text: string): string {
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}

/** Tampilan nomor untuk manusia: 6285339598383 → 0853-3959-8383. */
export function formatWaNumber(number: string): string {
  const local = number.startsWith("62") ? `0${number.slice(2)}` : number;
  return local.replace(/^(\d{4})(\d{4})(\d+)$/, "$1-$2-$3");
}

export type WaOrder = {
  number: string;
  customerName: string;
  serviceType: ServiceType;
  deliveryAddress?: string | null;
  paymentMethod: "CASH" | "QRIS";
  total: number;
  items: Array<{ name: string; quantity: number }>;
  note: string | null;
};

/** Pesan dari pembeli ke WhatsApp toko setelah memesan. */
export function buyerToShopMessage(order: WaOrder, shopName: string, statusUrl: string): string {
  const lines = [
    `Halo ${shopName}, saya ${order.customerName}.`,
    `Pesanan ${order.number} (${serviceLabel(order.serviceType)}):`,
    ...order.items.map((i) => `- ${i.quantity}× ${i.name}`),
    `Total ${formatRupiah(order.total)}, bayar ${order.paymentMethod === "CASH" ? "Cash" : "QRIS"}.`,
  ];
  if (order.deliveryAddress) lines.push(`Antar ke: ${order.deliveryAddress}`);
  if (order.note) lines.push(`Catatan: ${order.note}`);
  lines.push(`Status pesanan: ${statusUrl}`);
  return lines.join("\n");
}

/** Pesan dari toko ke pembeli saat pesanan selesai: terima kasih, lalu harapan produknya dinikmati dan bermanfaat. */
export function readyMessage(order: WaOrder, shopName: string): string {
  return [
    `Halo kak ${order.customerName}, terima kasih sudah order ${shopName} 🙏`,
    "Semoga ginger shot-nya bisa dinikmati dan bermanfaat untuk kesehatan kakak. Sehat selalu! 🧡",
  ].join("\n");
}
