import type { CreateOrderInput } from "./orders";

/** Baca FormData pesanan dari OrderForm. Validasi isi dilakukan oleh createOrder. */
export function parseOrderForm(fd: FormData): Omit<CreateOrderInput, "source"> {
  let items: Array<{ menuId: number; quantity: number }> = [];
  try {
    const raw = JSON.parse(String(fd.get("items") ?? "[]"));
    if (Array.isArray(raw)) {
      items = raw.map((i) => ({ menuId: Number(i?.menuId), quantity: Number(i?.quantity) }));
    }
  } catch {
    items = [];
  }
  return {
    items,
    customerName: String(fd.get("customerName") ?? ""),
    customerPhone: String(fd.get("customerPhone") ?? ""),
    viaWhatsapp: fd.get("viaWhatsapp") === "1",
    note: String(fd.get("note") ?? ""),
    serviceType: String(fd.get("serviceType") ?? "") as CreateOrderInput["serviceType"],
    paymentMethod: String(fd.get("paymentMethod") ?? "") as CreateOrderInput["paymentMethod"],
  };
}
