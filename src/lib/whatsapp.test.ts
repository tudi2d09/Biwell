import { describe, expect, it } from "vitest";
import { buyerToShopMessage, normalizeWaNumber, readyMessage, waLink, type WaOrder } from "./whatsapp";

describe("normalizeWaNumber", () => {
  it("format lokal 08… diubah ke 628…", () => {
    expect(normalizeWaNumber("085339598383")).toBe("6285339598383");
  });
  it("spasi, tanda hubung, dan +62 diterima", () => {
    expect(normalizeWaNumber("+62 853-3959-8383")).toBe("6285339598383");
    expect(normalizeWaNumber("62 853 3959 8383")).toBe("6285339598383");
  });
  it("nomor tanpa 0 di depan (853…) dianggap nomor Indonesia", () => {
    expect(normalizeWaNumber("85339598383")).toBe("6285339598383");
  });
  it("kosong → null", () => {
    expect(normalizeWaNumber("")).toBeNull();
    expect(normalizeWaNumber("   ")).toBeNull();
    expect(normalizeWaNumber(null)).toBeNull();
  });
  it("terlalu pendek, terlalu panjang, atau berisi huruf → error", () => {
    expect(() => normalizeWaNumber("0812")).toThrow("Nomor WhatsApp tidak valid");
    expect(() => normalizeWaNumber("08123456789012345")).toThrow("Nomor WhatsApp tidak valid");
    expect(() => normalizeWaNumber("08abc")).toThrow("Nomor WhatsApp tidak valid");
  });
});

describe("waLink", () => {
  it("membuat link wa.me dengan teks ter-encode", () => {
    expect(waLink("6285339598383", "Halo kak, #001 siap & enak")).toBe(
      "https://wa.me/6285339598383?text=Halo%20kak%2C%20%23001%20siap%20%26%20enak",
    );
  });
});

const order: WaOrder = {
  number: "#001",
  customerName: "Angky",
  serviceType: "PICKUP",
  paymentMethod: "QRIS",
  total: 45000,
  items: [{ name: "Biwell Ginger Shot", quantity: 3 }],
  note: null,
};

describe("pesan WhatsApp", () => {
  it("pesan pembeli ke toko berisi data pesanan dan link status", () => {
    const text = buyerToShopMessage(order, "Biwell Shot", "https://biwell.example/pesanan/abc");
    expect(text).toContain("Halo Biwell Shot, saya Angky.");
    expect(text).toContain("Pesanan #001 (Ambil di toko)");
    expect(text).toContain("3× Biwell Ginger Shot");
    expect(text).toContain("Total Rp45.000, bayar QRIS");
    expect(text).toContain("https://biwell.example/pesanan/abc");
  });

  it("catatan ikut dikirim bila ada", () => {
    expect(buyerToShopMessage({ ...order, note: "ambil jam 10" }, "Biwell Shot", "x")).toContain("Catatan: ambil jam 10");
  });

  it("alamat antar ikut dikirim bila diantar", () => {
    const text = buyerToShopMessage({ ...order, serviceType: "DELIVERY", deliveryAddress: "Jl. Pantai Berawa 9, Canggu" }, "Biwell Shot", "x");
    expect(text).toContain("Pesanan #001 (Diantar)");
    expect(text).toContain("Antar ke: Jl. Pantai Berawa 9, Canggu");
  });

  it("pesan siap untuk ambil di toko", () => {
    expect(readyMessage(order, "Biwell Shot")).toBe(
      "Halo kak Angky, terima kasih sudah order Biwell Shot 🙏\nSemoga ginger shot-nya bisa dinikmati dan bermanfaat untuk kesehatan kakak. Sehat selalu! 🧡",
    );
  });

  it("pesan selesai tanpa nomor pesanan dan tanpa status antar", () => {
    const text = readyMessage({ ...order, serviceType: "DELIVERY" }, "Biwell Shot");
    expect(text).not.toContain("#001");
    expect(text).not.toContain("antar");
  });
});
