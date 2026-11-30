import type { CreateOrderInput } from "./orders";

/** Baca FormData pesanan dari OrderForm (satu produk + jumlah botol). Validasi isi dilakukan oleh createOrder. */
export function parseOrderForm(fd: FormData): Omit<CreateOrderInput, "source"> {
  return {
    items: [{ menuId: Number(fd.get("productId")), quantity: Number(fd.get("quantity")) }],
    customerName: String(fd.get("customerName") ?? ""),
    customerPhone: String(fd.get("customerPhone") ?? ""),
    viaWhatsapp: fd.get("viaWhatsapp") === "1",
    deliveryAddress: String(fd.get("deliveryAddress") ?? ""),
    note: String(fd.get("note") ?? ""),
    serviceType: String(fd.get("serviceType") ?? "") as CreateOrderInput["serviceType"],
    paymentMethod: String(fd.get("paymentMethod") ?? "") as CreateOrderInput["paymentMethod"],
  };
}
