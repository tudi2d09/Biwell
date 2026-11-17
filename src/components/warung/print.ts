import { buildReceiptLines, encodeEscPos, rawbtUrl, type ReceiptOrder } from "@/lib/receipt";

export type PrintSettings = { shopName: string; paperWidth: 58 | 80 };

/** URL RawBT untuk mencetak struk pesanan. */
export function receiptUrl(order: ReceiptOrder, settings: PrintSettings): string {
  return rawbtUrl(encodeEscPos(buildReceiptLines(order, settings)));
}

/** Kirim struk ke aplikasi RawBT (Android) yang terhubung ke printer Bluetooth. */
export function printReceipt(order: ReceiptOrder, settings: PrintSettings) {
  window.location.href = receiptUrl(order, settings);
}
