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
  serviceType: "TAKEAWAY",
  paymentMethod: "QRIS",
  total: 20000,
  items: [{ name: "Ayam rempah ½ nasi", quantity: 1 }],
  note: null,
};

describe("pesan WhatsApp", () => {
  it("pesan pembeli ke warung berisi data pesanan dan link status", () => {
    const text = buyerToShopMessage(order, "YANBENJO", "https://kasirin-omega.vercel.app/pesanan/abc");
    expect(text).toContain("Halo YANBENJO, saya Angky.");
    expect(text).toContain("Pesanan #001 (Dibungkus)");
    expect(text).toContain("1× Ayam rempah ½ nasi");
    expect(text).toContain("Total Rp20.000, bayar QRIS");
    expect(text).toContain("https://kasirin-omega.vercel.app/pesanan/abc");
  });

  it("catatan ikut dikirim bila ada", () => {
    expect(buyerToShopMessage({ ...order, note: "sambal dipisah" }, "YANBENJO", "x")).toContain("Catatan: sambal dipisah");
  });

  it("pesan siap: cukup bilang pesanan sudah siap", () => {
    expect(readyMessage(order, "YANBENJO")).toBe("Halo kak Angky, pesanan #001 di YANBENJO sudah siap.\nTerima kasih sudah memesan 🙏");
  });

  it("pesan siap sama untuk makan di tempat, tanpa kata antar ke meja", () => {
    const text = readyMessage({ ...order, serviceType: "DINE_IN" }, "YANBENJO");
    expect(text).toBe(readyMessage(order, "YANBENJO"));
    expect(text).not.toContain("antar");
    expect(text).not.toContain("diambil");
  });
});
