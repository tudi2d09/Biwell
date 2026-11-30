import { describe, expect, it } from "vitest";
import { buildReceiptLines, encodeEscPos, rawbtUrl, type ReceiptOrder } from "./receipt";

const order: ReceiptOrder = {
  number: "#001",
  createdAt: new Date("2026-11-17T04:05:00Z"),
  serviceType: "PICKUP",
  customerName: "Budi",
  items: [{ menuName: "Nasi Ayam", quantity: 2, unitPrice: 27000 }],
  total: 54000,
  paymentMethod: "CASH",
  status: "LUNAS",
  cashReceived: 60000,
  note: null,
};

describe("buildReceiptLines", () => {
  it("berisi data pesanan, total, kembalian, dan status LUNAS", () => {
    const text = buildReceiptLines(order, { shopName: "Biwell Shot", paperWidth: 58 }).join("\n");
    for (const s of ["Biwell Shot", "No: #001", "17/11/2026 12:05", "Ambil di toko", "Nama: Budi", "Nasi Ayam", "2 x 27.000", "54.000", "TOTAL", "Rp54.000", "Bayar: CASH", "Diterima", "60.000", "Kembali", "6.000", "** LUNAS **", "Terima kasih"]) {
      expect(text).toContain(s);
    }
  });

  it("setiap baris maksimal 32 karakter untuk kertas 58 mm", () => {
    const long = { ...order, items: [{ menuName: "Nasi Goreng Spesial Telur Dadar Ayam", quantity: 10, unitPrice: 125000 }], total: 1250000 };
    for (const l of buildReceiptLines(long, { shopName: "Biwell Shot", paperWidth: 58 })) expect(l.length).toBeLessThanOrEqual(32);
  });

  it("setiap baris maksimal 48 karakter untuk kertas 80 mm", () => {
    for (const l of buildReceiptLines(order, { shopName: "Biwell Shot", paperWidth: 80 })) expect(l.length).toBeLessThanOrEqual(48);
  });

  it("nama menu 40 karakter dipecah menjadi 2 baris", () => {
    const name = "A".repeat(40);
    const lines = buildReceiptLines({ ...order, items: [{ menuName: name, quantity: 1, unitPrice: 1000 }] }, { shopName: "Biwell Shot", paperWidth: 58 });
    expect(lines).toContain("A".repeat(32));
    expect(lines).toContain("A".repeat(8));
  });

  it("belum lunas dan catatan khusus", () => {
    const text = buildReceiptLines({ ...order, status: "MENUNGGU_BAYAR", cashReceived: null, note: "tidak pedas", serviceType: "DELIVERY", deliveryAddress: "Jl. Raya Ubud 1" }, { shopName: "Biwell Shot", paperWidth: 58 }).join("\n");
    expect(text).toContain("** BELUM LUNAS **");
    expect(text).toContain("Catatan: tidak pedas");
    expect(text).toContain("Diantar");
    expect(text).toContain("Alamat: Jl. Raya Ubud 1");
    expect(text).not.toContain("Kembali");
  });
});

describe("encodeEscPos", () => {
  it("diawali init dan diakhiri potong kertas", () => {
    const bytes = encodeEscPos(["Biwell Shot", "halo"]);
    expect(Array.from(bytes.slice(0, 2))).toEqual([0x1b, 0x40]);
    expect(Array.from(bytes.slice(-3))).toEqual([0x1d, 0x56, 0x01]);
  });

  it("karakter non-ASCII diganti tanda tanya", () => {
    const bytes = encodeEscPos(["é"]);
    expect(Array.from(bytes)).toContain(0x3f);
  });
});

describe("rawbtUrl", () => {
  it("intent RawBT berisi base64 dari bytes", () => {
    const bytes = new Uint8Array([0x1b, 0x40, 0x41]);
    const url = rawbtUrl(bytes);
    expect(url.startsWith("intent:base64,")).toBe(true);
    expect(url.endsWith("#Intent;scheme=rawbt;package=ru.a402d.rawbtprinter;end;")).toBe(true);
    const b64 = url.slice("intent:base64,".length, url.indexOf("#"));
    expect(Array.from(Buffer.from(b64, "base64"))).toEqual([0x1b, 0x40, 0x41]);
  });
});

describe("catatan dengan baris baru", () => {
  it("baris baru di catatan tidak menjadi tanda tanya", () => {
    const lines = buildReceiptLines({ ...order, note: "tidak pedas\nsambal dipisah" }, { shopName: "Biwell Shot", paperWidth: 58 });
    const bytes = encodeEscPos(lines);
    expect(Array.from(bytes)).not.toContain(0x3f);
    // Lebar 58 mm memotong catatan ke baris berikutnya; isinya tetap utuh.
    expect(lines.join(" ")).toContain("tidak pedas sambal");
    expect(lines.join(" ")).toContain("dipisah");
  });
});

describe("nomor WhatsApp pembeli di struk", () => {
  it("ditampilkan bila ada", () => {
    const text = buildReceiptLines({ ...order, customerPhone: "6285339598383" }, { shopName: "Biwell Shot", paperWidth: 58 }).join("\n");
    expect(text).toContain("WA: 0853-3959-8383");
  });
  it("tidak ditampilkan bila kosong", () => {
    const text = buildReceiptLines({ ...order, customerPhone: null }, { shopName: "Biwell Shot", paperWidth: 58 }).join("\n");
    expect(text).not.toContain("WA:");
  });
});
