import { beforeEach, describe, expect, it } from "vitest";
import { createTestDb } from "@/db/test-db";
import type { Db } from "@/db/client";
import { UserError } from "./errors";
import { adjustIngredientStock, createIngredient, listIngredients } from "./ingredients";
import { createMenu } from "./menus";
import {
  cancelOrder,
  confirmWhatsappOrder,
  createOrder,
  getOrderForAdmin,
  getPublicOrder,
  listOrdersForAdmin,
  markOrderDone,
  markOrderPaid,
  type CreateOrderInput,
} from "./orders";
import { setShopOpen, updateSettings } from "./settings";
import { saveImage } from "./images";

let db: Db;
let ayamId: number;
let menuId: number;
let input: CreateOrderInput;
const NOW = new Date("2026-11-17T05:00:00Z"); // 12.00 WIB

async function stockOf(name: string) {
  return (await listIngredients(db)).find((i) => i.name === name)!.stock;
}

beforeEach(async () => {
  db = await createTestDb();
  ayamId = (await createIngredient(db, { name: "Ayam", unit: "gram", stock: 5000, pricePerUnit: 60, lowStockThreshold: 1000 })).id;
  const nasiId = (await createIngredient(db, { name: "Nasi", unit: "gram", stock: 10000, pricePerUnit: 12, lowStockThreshold: 1000 })).id;
  menuId = await createMenu(db, {
    name: "Nasi Ayam",
    category: null,
    imageId: null,
    active: true,
    marginPercent: 10,
    composition: [
      { ingredientId: ayamId, quantity: 300 },
      { ingredientId: nasiId, quantity: 500 },
    ],
  });
  input = {
    customerName: "Budi",
    note: null,
    serviceType: "DINE_IN",
    paymentMethod: "CASH",
    source: "PEMBELI",
    items: [{ menuId, quantity: 2 }],
  };
});

describe("membuat pesanan", () => {
  it("nomor pesanan mulai #001 dan naik", async () => {
    expect((await createOrder(db, input, NOW)).number).toBe("#001");
    expect((await createOrder(db, input, NOW)).number).toBe("#002");
  });

  it("nomor kembali #001 di hari WIB berikutnya", async () => {
    await createOrder(db, input, NOW);
    expect((await createOrder(db, input, new Date("2026-11-17T17:10:00Z"))).number).toBe("#001");
  });

  it("lima pesanan bersamaan mendapat nomor berbeda", async () => {
    const results = await Promise.all(Array.from({ length: 5 }, () => createOrder(db, input, NOW)));
    expect(results.map((r) => r.number).sort()).toEqual(["#001", "#002", "#003", "#004", "#005"]);
  });

  it("total dihitung server dan item menu yang sama digabung", async () => {
    const { id } = await createOrder(db, { ...input, items: [{ menuId, quantity: 1 }, { menuId, quantity: 1 }] }, NOW);
    const [o] = await listOrdersForAdmin(db, { date: "2026-11-17" });
    expect(o.id).toBe(id);
    expect(o.total).toBe(54000);
    expect(o.items).toEqual([{ menuId, menuName: "Nasi Ayam", unitPrice: 27000, quantity: 2 }]);
    expect(o.status).toBe("MENUNGGU_BAYAR");
  });

  it("nama dan catatan dirapikan", async () => {
    await createOrder(db, { ...input, customerName: "  Budi  ", note: "  tidak pedas " }, NOW);
    const [o] = await listOrdersForAdmin(db, { date: "2026-11-17" });
    expect(o.customerName).toBe("Budi");
    expect(o.note).toBe("tidak pedas");
  });

  it("nama kosong ditolak dengan pesan jelas", async () => {
    await expect(createOrder(db, { ...input, customerName: "   " }, NOW)).rejects.toThrow("Nama pemesan wajib diisi");
  });

  it.each([
    ["nama 41 karakter", { customerName: "a".repeat(41) }],
    ["catatan 201 karakter", { note: "a".repeat(201) }],
    ["tanpa item", { items: [] }],
    ["jumlah 0", { items: [{ menuId: -1, quantity: 0 }] }],
    ["jumlah 100", { items: [{ menuId: -1, quantity: 100 }] }],
    ["jumlah pecahan", { items: [{ menuId: -1, quantity: 1.5 }] }],
    ["menu tidak ada", { items: [{ menuId: 9999, quantity: 1 }] }],
    ["metode bayar tidak dikenal", { paymentMethod: "DEBIT" }],
    ["tipe layanan tidak dikenal", { serviceType: "DELIVERY" }],
  ])("ditolak: %s", async (_label, patch) => {
    const bad = { ...input, ...patch } as CreateOrderInput;
    bad.items = bad.items.map((i) => ({ ...i, menuId: i.menuId === -1 ? menuId : i.menuId }));
    await expect(createOrder(db, bad, NOW)).rejects.toThrow(UserError);
  });

  it("menu nonaktif ditolak", async () => {
    const off = await createMenu(db, { name: "Off", category: null, imageId: null, active: false, marginPercent: 10, composition: [{ ingredientId: ayamId, quantity: 1 }] });
    await expect(createOrder(db, { ...input, items: [{ menuId: off, quantity: 1 }] }, NOW)).rejects.toThrow(UserError);
  });

  it("menu habis ditolak", async () => {
    await adjustIngredientStock(db, ayamId, 100);
    await expect(createOrder(db, input, NOW)).rejects.toThrow("habis");
  });

  it("harga dari klien diabaikan", async () => {
    await createOrder(db, { ...input, items: [{ menuId, quantity: 1, unitPrice: 1 } as never] }, NOW);
    expect((await listOrdersForAdmin(db, { date: "2026-11-17" }))[0].total).toBe(27000);
  });
});

describe("pembayaran", () => {
  it("lunas mengurangi stok sesuai komposisi × jumlah dan mencatat tanggal WIB", async () => {
    const { id } = await createOrder(db, input, NOW);
    const paidAt = new Date("2026-11-17T16:30:00Z"); // 23.30 WIB
    const res = await markOrderPaid(db, id, { cashReceived: 60000 }, paidAt);
    expect(res.warnings).toEqual([]);
    const [o] = await listOrdersForAdmin(db, { date: "2026-11-17" });
    expect(o.status).toBe("LUNAS");
    expect(o.paidDate).toBe("2026-11-17");
    expect(o.cashReceived).toBe(60000);
    expect(await stockOf("Ayam")).toBe(4400);
    expect(await stockOf("Nasi")).toBe(9000);
  });

  it("menekan Lunas dua kali hanya mengurangi stok sekali", async () => {
    const { id } = await createOrder(db, input, NOW);
    await markOrderPaid(db, id, {}, NOW);
    await expect(markOrderPaid(db, id, {}, NOW)).rejects.toThrow("Pesanan sudah diproses");
    expect(await stockOf("Ayam")).toBe(4400);
  });

  it("Lunas bersamaan dua kali tetap hanya sekali", async () => {
    const { id } = await createOrder(db, input, NOW);
    const results = await Promise.allSettled([markOrderPaid(db, id, {}, NOW), markOrderPaid(db, id, {}, NOW)]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await stockOf("Ayam")).toBe(4400);
  });

  it("uang diterima kurang dari total ditolak", async () => {
    const { id } = await createOrder(db, input, NOW);
    await expect(markOrderPaid(db, id, { cashReceived: 50000 }, NOW)).rejects.toThrow("Uang diterima kurang dari total");
  });

  it("stok tidak cukup saat lunas: tetap lunas, stok minus, ada peringatan", async () => {
    const { id } = await createOrder(db, input, NOW);
    await adjustIngredientStock(db, ayamId, 500);
    const res = await markOrderPaid(db, id, {}, NOW);
    expect(res.warnings).toEqual(["Stok Ayam menjadi minus (-100 gram)"]);
    expect(await stockOf("Ayam")).toBe(-100);
  });

  it("selesai hanya dari lunas", async () => {
    const { id } = await createOrder(db, input, NOW);
    await expect(markOrderDone(db, id)).rejects.toThrow(UserError);
    await markOrderPaid(db, id, {}, NOW);
    await markOrderDone(db, id);
    expect((await listOrdersForAdmin(db, { date: "2026-11-17" }))[0].status).toBe("SELESAI");
  });

  it("batal hanya dari menunggu bayar dan tidak mengubah stok", async () => {
    const a = await createOrder(db, input, NOW);
    await cancelOrder(db, a.id);
    expect(await stockOf("Ayam")).toBe(5000);
    const b = await createOrder(db, input, NOW);
    await markOrderPaid(db, b.id, {}, NOW);
    await expect(cancelOrder(db, b.id)).rejects.toThrow(UserError);
  });

  it("filter status di daftar pesanan warung", async () => {
    const a = await createOrder(db, input, NOW);
    await createOrder(db, input, NOW);
    await markOrderPaid(db, a.id, {}, NOW);
    const lunas = await listOrdersForAdmin(db, { date: "2026-11-17", status: ["LUNAS"] });
    expect(lunas.map((o) => o.number)).toEqual(["#001"]);
  });
});

describe("pesanan publik", () => {
  it("token salah → null", async () => {
    expect(await getPublicOrder(db, "salah")).toBeNull();
  });

  it("hanya berisi data aman", async () => {
    const { publicToken } = await createOrder(db, { ...input, note: "pedas" }, NOW);
    const o = await getPublicOrder(db, publicToken);
    expect(o).not.toBeNull();
    expect(o).not.toHaveProperty("id");
    expect(o).not.toHaveProperty("publicToken");
    expect(o).not.toHaveProperty("cashReceived");
    expect(o).toMatchObject({ number: "#001", customerName: "Budi", note: "pedas", total: 54000, status: "MENUNGGU_BAYAR", qrisImageUrl: null });
    expect(o!.items).toEqual([{ name: "Nasi Ayam", quantity: 2, unitPrice: 27000 }]);
  });

  it("pesanan QRIS menyertakan gambar QRIS warung", async () => {
    const imgId = await saveImage(db, { mime: "image/png", data: new Uint8Array([1]) });
    await updateSettings(db, { qrisImageId: imgId });
    const { publicToken } = await createOrder(db, { ...input, paymentMethod: "QRIS" }, NOW);
    expect((await getPublicOrder(db, publicToken))!.qrisImageUrl).toBe(`/api/gambar/${imgId}`);
  });
});

describe("warung tutup", () => {
  it("pesanan pembeli ditolak saat warung tutup", async () => {
    await setShopOpen(db, false, NOW);
    await expect(createOrder(db, input, NOW)).rejects.toThrow("Maaf kak, warung sedang tutup");
  });

  it("kasir tetap bisa membuat pesanan manual saat tutup", async () => {
    await setShopOpen(db, false, NOW);
    expect((await createOrder(db, { ...input, source: "KASIR" }, NOW)).number).toBe("#001");
  });

  it("pesanan pembeli diterima lagi setelah warung dibuka", async () => {
    await setShopOpen(db, false, NOW);
    await setShopOpen(db, true, NOW);
    expect((await createOrder(db, input, NOW)).number).toBe("#001");
  });
});

describe("nomor WhatsApp pembeli", () => {
  it("nomor disimpan dalam format WhatsApp (62…)", async () => {
    const { id } = await createOrder(db, { ...input, customerPhone: "0853-3959-8383" }, NOW);
    expect((await getOrderForAdmin(db, id)).customerPhone).toBe("6285339598383");
  });

  it("nomor boleh kosong", async () => {
    const { id } = await createOrder(db, { ...input, customerPhone: "  " }, NOW);
    expect((await getOrderForAdmin(db, id)).customerPhone).toBeNull();
  });

  it("nomor tidak valid ditolak dengan pesan jelas", async () => {
    await expect(createOrder(db, { ...input, customerPhone: "0812" }, NOW)).rejects.toThrow("Nomor WhatsApp tidak valid");
  });

  it("pesanan publik berisi nomor WhatsApp warung, bukan nomor pembeli", async () => {
    await updateSettings(db, { whatsappNumber: "0811-2222-3333" });
    const { publicToken } = await createOrder(db, { ...input, customerPhone: "085339598383" }, NOW);
    const o = (await getPublicOrder(db, publicToken))!;
    expect(o.shopWhatsapp).toBe("6281122223333");
    expect(o.shopName).toBe("YANBENJO");
    expect(o).not.toHaveProperty("customerPhone");
  });
});

describe("jadwal buka otomatis dan pesanan", () => {
  it("pesanan pembeli ditolak di luar jam buka", async () => {
    await updateSettings(db, { scheduleEnabled: true, openTime: "08:00", closeTime: "21:00" });
    const night = new Date("2026-11-17T22:00:00+07:00");
    await expect(createOrder(db, input, night)).rejects.toThrow("Maaf kak, warung sedang tutup");
    const noon = new Date("2026-11-17T12:00:00+07:00");
    expect((await createOrder(db, input, noon)).number).toBe("#001");
  });
});

describe("pesan lewat WhatsApp", () => {
  const waInput = () => ({ ...input, viaWhatsapp: true, customerPhone: "0853-3959-8383" });

  beforeEach(async () => {
    await updateSettings(db, { whatsappNumber: "0811-2222-3333" });
  });

  it("pesanan WA wajib mengisi nomor WhatsApp", async () => {
    await expect(createOrder(db, { ...waInput(), customerPhone: "" }, NOW)).rejects.toThrow("Nomor WhatsApp wajib diisi");
  });

  it("pesanan WA ditolak bila warung belum mengisi nomor WhatsApp", async () => {
    await updateSettings(db, { whatsappNumber: "" });
    await expect(createOrder(db, waInput(), NOW)).rejects.toThrow("belum bisa menerima pesanan lewat WhatsApp");
  });

  it("pesanan WA bisa makan di tempat atau dibungkus sesuai pilihan pembeli", async () => {
    const a = await createOrder(db, { ...waInput(), serviceType: "DINE_IN" }, NOW);
    expect((await getOrderForAdmin(db, a.id)).serviceType).toBe("DINE_IN");
    const b = await createOrder(db, { ...waInput(), serviceType: "TAKEAWAY" }, NOW);
    expect((await getOrderForAdmin(db, b.id)).serviceType).toBe("TAKEAWAY");
  });

  it("pesanan WA belum muncul di papan kasir sebelum dikonfirmasi lewat WhatsApp", async () => {
    const { publicToken } = await createOrder(db, waInput(), NOW);
    expect(await listOrdersForAdmin(db, { date: "2026-11-17" })).toEqual([]);
    expect((await getPublicOrder(db, publicToken))!).toMatchObject({ viaWhatsapp: true, whatsappConfirmed: false });

    await confirmWhatsappOrder(db, publicToken, NOW);
    const list = await listOrdersForAdmin(db, { date: "2026-11-17" });
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ viaWhatsapp: true, customerPhone: "6285339598383" });
    expect((await getPublicOrder(db, publicToken))!.whatsappConfirmed).toBe(true);
  });

  it("konfirmasi dua kali aman, token salah ditolak", async () => {
    const { publicToken } = await createOrder(db, waInput(), NOW);
    await confirmWhatsappOrder(db, publicToken, NOW);
    await confirmWhatsappOrder(db, publicToken, NOW);
    expect(await listOrdersForAdmin(db, { date: "2026-11-17" })).toHaveLength(1);
    await expect(confirmWhatsappOrder(db, "token-salah-tidak-ada-123", NOW)).rejects.toThrow("Pesanan tidak ditemukan");
  });

  it("pesanan biasa langsung muncul tanpa konfirmasi", async () => {
    await createOrder(db, input, NOW);
    expect(await listOrdersForAdmin(db, { date: "2026-11-17" })).toHaveLength(1);
  });
});
