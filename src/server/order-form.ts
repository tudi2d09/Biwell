import { qtyField } from "@/lib/order-fields";
import type { CreateOrderInput } from "./orders";

const PREFIX = qtyField("");

/** Baca FormData pesanan dari form pembeli dan kasir: satu isian jumlah per ukuran. Validasi isi dilakukan oleh createOrder. */
export function parseOrderForm(fd: FormData): Omit<CreateOrderInput, "source"> {
  const items = [...fd.entries()]
    .filter(([key]) => key.startsWith(PREFIX))
    .map(([key, value]) => ({ menuId: Number(key.slice(PREFIX.length)), quantity: Number(value) }))
    .filter((i) => i.quantity !== 0);
  return {
    items,
    customerName: String(fd.get("customerName") ?? ""),
    customerPhone: String(fd.get("customerPhone") ?? ""),
    viaWhatsapp: fd.get("viaWhatsapp") === "1",
    deliveryAddress: String(fd.get("deliveryAddress") ?? ""),
    note: String(fd.get("note") ?? ""),
    serviceType: String(fd.get("serviceType") ?? "") as CreateOrderInput["serviceType"],
    paymentMethod: String(fd.get("paymentMethod") ?? "") as CreateOrderInput["paymentMethod"],
  };
}
