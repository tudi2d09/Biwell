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
      fd({ items: '[{"menuId":3,"quantity":2}]', customerName: "Budi", customerPhone: "0812 3456 7890", note: "pedas", serviceType: "TAKEAWAY", paymentMethod: "QRIS" }),
    );
    expect(r).toEqual({
      items: [{ menuId: 3, quantity: 2 }],
      customerName: "Budi",
      customerPhone: "0812 3456 7890",
      viaWhatsapp: false,
      note: "pedas",
      serviceType: "TAKEAWAY",
      paymentMethod: "QRIS",
    });
  });

  it("items rusak menjadi daftar kosong (ditolak oleh createOrder)", () => {
    expect(parseOrderForm(fd({ items: "bukan json" })).items).toEqual([]);
    expect(parseOrderForm(fd({ items: '{"a":1}' })).items).toEqual([]);
  });

  it("hanya menyalin menuId dan quantity dari tiap item", () => {
    const r = parseOrderForm(fd({ items: '[{"menuId":1,"quantity":1,"unitPrice":1}]' }));
    expect(r.items).toEqual([{ menuId: 1, quantity: 1 }]);
  });

  it("menandai pesanan lewat WhatsApp", () => {
    expect(parseOrderForm(fd({ items: "[]", viaWhatsapp: "1" })).viaWhatsapp).toBe(true);
  });
});
