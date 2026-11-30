import type { OrderStatus, PaymentMethod, ServiceType } from "@/db/schema";
import { formatWibDateTime } from "./dates";
import { formatNumber, formatRupiah } from "./money";
import { serviceLabel } from "./service";
import { formatWaNumber } from "./whatsapp";

export type ReceiptOrder = {
  number: string;
  createdAt: Date | string;
  serviceType: ServiceType;
  customerName: string;
  /** Nomor WhatsApp pembeli (format 62…), opsional. */
  customerPhone?: string | null;
  /** Alamat antar bila diantar. */
  deliveryAddress?: string | null;
  items: Array<{ menuName: string; quantity: number; unitPrice: number }>;
  total: number;
  paymentMethod: PaymentMethod;
  status: OrderStatus;
  cashReceived: number | null;
  note: string | null;
};

export function charsPerLine(paperWidth: 58 | 80): number {
  return paperWidth === 80 ? 48 : 32;
}

/** Pecah teks menjadi baris dengan lebar maksimal (memotong per kata bila bisa). */
function wrap(text: string, width: number): string[] {
  const out: string[] = [];
  // Baris baru/tab dari input pengguna dijadikan spasi agar tidak tercetak sebagai "?".
  let rest = text.replace(/\s+/g, " ").trim();
  while (rest.length > width) {
    let cut = rest.lastIndexOf(" ", width);
    if (cut <= 0) cut = width;
    out.push(rest.slice(0, cut).trimEnd());
    rest = rest.slice(cut).trimStart();
  }
  if (rest.length > 0) out.push(rest);
  return out;
}

function leftRight(left: string, right: string, width: number): string[] {
  if (left.length + 1 + right.length <= width) {
    return [left + " ".repeat(width - left.length - right.length) + right];
  }
  return [...wrap(left, width), right.padStart(width)];
}

function center(text: string, width: number): string[] {
  return wrap(text, width).map((l) => " ".repeat(Math.floor((width - l.length) / 2)) + l);
}

/** Baris-baris teks struk, setiap baris ≤ 32 (58 mm) atau ≤ 48 (80 mm) karakter. */
export function buildReceiptLines(order: ReceiptOrder, opts: { shopName: string; paperWidth: 58 | 80 }): string[] {
  const w = charsPerLine(opts.paperWidth);
  const line = "-".repeat(w);
  const paid = order.status === "LUNAS" || order.status === "SELESAI";
  const lines: string[] = [
    ...center(opts.shopName, w),
    line,
    ...wrap(`No: ${order.number}`, w),
    formatWibDateTime(new Date(order.createdAt)),
    serviceLabel(order.serviceType),
    ...wrap(`Nama: ${order.customerName}`, w),
    ...(order.customerPhone ? [`WA: ${formatWaNumber(order.customerPhone)}`] : []),
    ...(order.deliveryAddress ? wrap(`Alamat: ${order.deliveryAddress}`, w) : []),
    line,
  ];
  for (const item of order.items) {
    lines.push(...wrap(item.menuName, w));
    lines.push(
      ...leftRight(`${item.quantity} x ${formatNumber(item.unitPrice)}`, formatNumber(item.quantity * item.unitPrice), w),
    );
  }
  lines.push(line, ...leftRight("TOTAL", formatRupiah(order.total), w), `Bayar: ${order.paymentMethod}`);
  if (order.paymentMethod === "CASH" && paid && order.cashReceived != null) {
    lines.push(...leftRight("Diterima", formatNumber(order.cashReceived), w));
    lines.push(...leftRight("Kembali", formatNumber(order.cashReceived - order.total), w));
  }
  if (order.note) lines.push(line, ...wrap(`Catatan: ${order.note}`, w));
  lines.push(line, ...center(paid ? "** LUNAS **" : "** BELUM LUNAS **", w), ...center("Terima kasih", w));
  return lines;
}

/** Ubah baris teks menjadi perintah ESC/POS: init, teks ASCII, feed, potong. Baris pertama dicetak tebal. */
export function encodeEscPos(lines: string[]): Uint8Array {
  const bytes: number[] = [0x1b, 0x40];
  lines.forEach((text, i) => {
    if (i === 0) bytes.push(0x1b, 0x45, 0x01);
    for (const ch of text) {
      const code = ch.codePointAt(0)!;
      bytes.push(code >= 0x20 && code < 0x7f ? code : 0x3f);
    }
    bytes.push(0x0a);
    if (i === 0) bytes.push(0x1b, 0x45, 0x00);
  });
  bytes.push(0x0a, 0x0a, 0x0a, 0x1d, 0x56, 0x01);
  return Uint8Array.from(bytes);
}

/** URL intent Android untuk aplikasi RawBT yang mencetak ke printer Bluetooth. */
export function rawbtUrl(bytes: Uint8Array): string {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return `intent:base64,${btoa(binary)}#Intent;scheme=rawbt;package=ru.a402d.rawbtprinter;end;`;
}
