import { formatRupiah } from "./money";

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
  serviceType: "DINE_IN" | "TAKEAWAY";
  paymentMethod: "CASH" | "QRIS";
  total: number;
  items: Array<{ name: string; quantity: number }>;
  note: string | null;
};

/** Pesan dari pembeli ke WhatsApp warung setelah memesan. */
export function buyerToShopMessage(order: WaOrder, shopName: string, statusUrl: string): string {
  const lines = [
    `Halo ${shopName}, saya ${order.customerName}.`,
    `Pesanan ${order.number} (${order.serviceType === "DINE_IN" ? "Makan di tempat" : "Dibungkus"}):`,
    ...order.items.map((i) => `- ${i.quantity}× ${i.name}`),
    `Total ${formatRupiah(order.total)}, bayar ${order.paymentMethod === "CASH" ? "Cash" : "QRIS"}.`,
  ];
  if (order.note) lines.push(`Catatan: ${order.note}`);
  lines.push(`Status pesanan: ${statusUrl}`);
  return lines.join("\n");
}

/** Pesan dari warung ke pembeli saat pesanan selesai/siap. */
export function readyMessage(order: WaOrder, shopName: string): string {
  const next = order.serviceType === "TAKEAWAY" ? "silakan diambil di kasir ya." : "segera kami antar ke meja ya.";
  return [`Halo kak ${order.customerName}, pesanan ${order.number} di ${shopName} sudah siap, ${next}`, "Terima kasih sudah memesan 🙏"].join(
    "\n",
  );
}
