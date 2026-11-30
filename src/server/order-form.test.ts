import { describe, expect, it } from "vitest";
import { parseOrderForm } from "./order-form";

function fd(entries: Record<string, string>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(entries)) f.set(k, v);
  return f;
}

describe("parseOrderForm", () => {
  it("membaca semua field", () => {
    const r = parseOrderForm(
      fd({
        productId: "3",
        quantity: "5",
        customerName: "Budi",
        customerPhone: "0812 3456 7890",
        deliveryAddress: "Jl. Raya Ubud 1",
        note: "antar sore",
        serviceType: "DELIVERY",
        paymentMethod: "QRIS",
      }),
    );
    expect(r).toEqual({
      items: [{ menuId: 3, quantity: 5 }],
      customerName: "Budi",
      customerPhone: "0812 3456 7890",
      viaWhatsapp: false,
      deliveryAddress: "Jl. Raya Ubud 1",
      note: "antar sore",
      serviceType: "DELIVERY",
      paymentMethod: "QRIS",
    });
  });

  it("jumlah tidak valid menjadi NaN (ditolak oleh createOrder)", () => {
    expect(parseOrderForm(fd({ productId: "1", quantity: "dua" })).items[0].quantity).toBeNaN();
  });

  it("menandai pesanan lewat WhatsApp", () => {
    expect(parseOrderForm(fd({ viaWhatsapp: "1" })).viaWhatsapp).toBe(true);
  });
});
