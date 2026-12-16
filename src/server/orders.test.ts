import { beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { orderItems } from "@/db/schema";
import { createTestDb } from "@/db/test-db";
import type { Db } from "@/db/client";
import { UserError } from "./errors";
import { createIngredient } from "./ingredients";
import { getProduct, listProducts, setProductStock, updateProduct } from "./product";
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
/** Botol 100 ml. */
let menuId: number;
/** Botol 250 ml. */
let besarId: number;
let input: CreateOrderInput;
const NOW = new Date("2026-11-17T04:00:00Z"); // 12.00 WITA

async function bottles() {
  return (await getProduct(db, menuId)).stock;
}

beforeEach(async () => {
  db = await createTestDb();
  const jahe = await createIngredient(db, { name: "Jahe", unit: "gram", stock: 5000, purchasePrice: 40000, purchaseQty: 1000, lowStockThreshold: 1000 });
  [, { id: menuId }, { id: besarId }] = await listProducts(db);
  // HPP: 1000 g × Rp40 = Rp40.000 per batch ÷ 30 botol = Rp1.333,33 per botol.
  await updateProduct(db, menuId, {
    name: "Ginger Shot",
    imageId: null,
    active: true,
    price: 15000,
    batchYield: 30,
    lowStockThreshold: 5,
    composition: [{ ingredientId: jahe.id, quantity: 1000 }],
  });
  await setProductStock(db, menuId, 50);
  input = {
    customerName: "Budi",
    note: null,
    serviceType: "PICKUP",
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

  it("nomor kembali #001 di hari WITA berikutnya", async () => {
    await createOrder(db, input, NOW);
    expect((await createOrder(db, input, new Date("2026-11-17T16:10:00Z"))).number).toBe("#001");
  });

  it("lima pesanan bersamaan mendapat nomor berbeda", async () => {
    const results = await Promise.all(Array.from({ length: 5 }, () => createOrder(db, input, NOW)));
    expect(results.map((r) => r.number).sort()).toEqual(["#001", "#002", "#003", "#004", "#005"]);
  });

  it("total dihitung server dan item menu yang sama digabung", async () => {
    const { id } = await createOrder(db, { ...input, items: [{ menuId, quantity: 1 }, { menuId, quantity: 1 }] }, NOW);
    const [o] = await listOrdersForAdmin(db, { date: "2026-11-17" });
    expect(o.id).toBe(id);
    expect(o.total).toBe(30000);
    expect(o.items).toEqual([{ menuId, menuName: "Ginger Shot 100 ml", sizeMl: 100, unitPrice: 15000, quantity: 2 }]);
    expect(o.status).toBe("MENUNGGU_BAYAR");
  });

  it("satu pesanan bisa berisi beberapa ukuran: total dan stok dihitung per ukuran", async () => {
    await updateProduct(db, besarId, { name: "Ginger Shot", imageId: null, active: true, price: 40000, batchYield: 1, lowStockThreshold: 0, composition: [] });
    await setProductStock(db, besarId, 3);
    const items = [{ menuId, quantity: 2 }, { menuId: besarId, quantity: 3 }];
    const { id } = await createOrder(db, { ...input, items }, NOW);
    const o = await getOrderForAdmin(db, id);
    expect(o.total).toBe(150000);
    expect(o.items.map((i) => [i.menuName, i.sizeMl, i.quantity])).toEqual([["Ginger Shot 100 ml", 100, 2], ["Ginger Shot 250 ml", 250, 3]]);
    await markOrderPaid(db, id, {}, NOW);
    expect((await listProducts(db)).map((p) => p.stock)).toEqual([0, 48, 0]);
    await expect(createOrder(db, { ...input, items }, NOW)).rejects.toThrow("Ginger Shot 250 ml sedang habis");
  });

  it("ukuran yang belum ada harganya ditolak", async () => {
    await expect(createOrder(db, { ...input, items: [{ menuId: besarId, quantity: 1 }] }, NOW)).rejects.toThrow("250 ml belum diatur");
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
    ["produk tidak ada", { items: [{ menuId: 9999, quantity: 1 }] }],
    ["metode bayar tidak dikenal", { paymentMethod: "DEBIT" }],
    ["tipe layanan tidak dikenal", { serviceType: "DINE_IN" }],
    ["antar tanpa alamat", { serviceType: "DELIVERY", customerPhone: "081234567890", deliveryAddress: "  " }],
    ["antar tanpa nomor WhatsApp", { serviceType: "DELIVERY", deliveryAddress: "Jl. Raya Ubud 1" }],
  ])("ditolak: %s", async (_label, patch) => {
    const bad = { ...input, ...patch } as CreateOrderInput;
    bad.items = bad.items.map((i) => ({ ...i, menuId: i.menuId === -1 ? menuId : i.menuId }));
    await expect(createOrder(db, bad, NOW)).rejects.toThrow(UserError);
  });

  it("produk nonaktif tidak bisa dipesan pembeli", async () => {
    const p = await getProduct(db, menuId);
    await updateProduct(db, menuId, { ...p, active: false, composition: [] });
    await expect(createOrder(db, input, NOW)).rejects.toThrow("habis");
  });

  it("stok botol habis: pembeli ditolak, kasir tetap bisa", async () => {
    await setProductStock(db, menuId, 0);
    await expect(createOrder(db, input, NOW)).rejects.toThrow("habis");
    expect((await createOrder(db, { ...input, source: "KASIR" }, NOW)).number).toBe("#001");
  });

  it("pembeli tidak bisa memesan melebihi stok botol", async () => {
    await setProductStock(db, menuId, 3);
    await expect(createOrder(db, { ...input, items: [{ menuId, quantity: 4 }] }, NOW)).rejects.toThrow("tinggal 3 botol");
  });

  it("harga belum diatur ditolak", async () => {
    const p = await getProduct(db, menuId);
    await updateProduct(db, menuId, { ...p, price: 0, composition: [] });
    await expect(createOrder(db, { ...input, source: "KASIR" }, NOW)).rejects.toThrow("Harga Ginger Shot 100 ml belum diatur");
  });

  it("pesanan antar menyimpan alamat", async () => {
    const { id } = await createOrder(
      db,
      { ...input, serviceType: "DELIVERY", customerPhone: "081234567890", deliveryAddress: "  Jl. Raya Ubud 1 " },
      NOW,
    );
    expect((await getOrderForAdmin(db, id)).deliveryAddress).toBe("Jl. Raya Ubud 1");
  });

  it("alamat diabaikan untuk ambil di toko", async () => {
    const { id } = await createOrder(db, { ...input, deliveryAddress: "Jl. X" }, NOW);
    expect((await getOrderForAdmin(db, id)).deliveryAddress).toBeNull();
  });

  it("HPP per botol dicatat di item pesanan", async () => {
    const { id } = await createOrder(db, input, NOW);
    const [item] = await db.select().from(orderItems).where(eq(orderItems.orderId, id));
    expect(item.unitCost).toBeCloseTo(1333.33, 2);
  });

  it("harga dari klien diabaikan", async () => {
    await createOrder(db, { ...input, items: [{ menuId, quantity: 1, unitPrice: 1 } as never] }, NOW);
    expect((await listOrdersForAdmin(db, { date: "2026-11-17" }))[0].total).toBe(15000);
  });
});

describe("pembayaran", () => {
  it("lunas mengurangi stok botol dan mencatat tanggal WITA", async () => {
    const { id } = await createOrder(db, input, NOW);
    const paidAt = new Date("2026-11-17T15:30:00Z"); // 23.30 WITA
    const res = await markOrderPaid(db, id, { cashReceived: 60000 }, paidAt);
    expect(res.warnings).toEqual([]);
    const [o] = await listOrdersForAdmin(db, { date: "2026-11-17" });
    expect(o.status).toBe("LUNAS");
    expect(o.paidDate).toBe("2026-11-17");
    expect(o.cashReceived).toBe(60000);
    expect(await bottles()).toBe(48);
  });

  it("menekan Lunas dua kali hanya mengurangi stok sekali", async () => {
    const { id } = await createOrder(db, input, NOW);
    await markOrderPaid(db, id, {}, NOW);
    await expect(markOrderPaid(db, id, {}, NOW)).rejects.toThrow("Pesanan sudah diproses");
    expect(await bottles()).toBe(48);
  });

  it("Lunas bersamaan dua kali tetap hanya sekali", async () => {
    const { id } = await createOrder(db, input, NOW);
    const results = await Promise.allSettled([markOrderPaid(db, id, {}, NOW), markOrderPaid(db, id, {}, NOW)]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await bottles()).toBe(48);
  });

  it("uang diterima kurang dari total ditolak", async () => {
    const { id } = await createOrder(db, input, NOW);
    await expect(markOrderPaid(db, id, { cashReceived: 20000 }, NOW)).rejects.toThrow("Uang diterima kurang dari total");
  });

  it("stok botol tidak cukup saat lunas: tetap lunas, stok minus, ada peringatan", async () => {
    const { id } = await createOrder(db, input, NOW);
    await setProductStock(db, menuId, 1);
    const res = await markOrderPaid(db, id, {}, NOW);
    expect(res.warnings[0]).toContain("Stok Ginger Shot tercatat minus (-1 botol)");
    expect(await bottles()).toBe(-1);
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
    expect(await bottles()).toBe(50);
    const b = await createOrder(db, input, NOW);
    await markOrderPaid(db, b.id, {}, NOW);
    await expect(cancelOrder(db, b.id)).rejects.toThrow(UserError);
  });

  it("filter status di daftar pesanan toko", async () => {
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
    const { publicToken } = await createOrder(db, { ...input, note: "ambil pagi" }, NOW);
    const o = await getPublicOrder(db, publicToken);
    expect(o).not.toBeNull();
    expect(o).not.toHaveProperty("id");
    expect(o).not.toHaveProperty("publicToken");
    expect(o).not.toHaveProperty("cashReceived");
    expect(o).toMatchObject({ number: "#001", customerName: "Budi", note: "ambil pagi", total: 30000, status: "MENUNGGU_BAYAR", qrisImageUrl: null });
    expect(o!.items).toEqual([{ name: "Ginger Shot 100 ml", sizeMl: 100, quantity: 2, unitPrice: 15000 }]);
  });

  it("pesanan QRIS menyertakan gambar QRIS toko", async () => {
    const imgId = await saveImage(db, { mime: "image/png", data: new Uint8Array([1]) });
    await updateSettings(db, { qrisImageId: imgId });
    const { publicToken } = await createOrder(db, { ...input, paymentMethod: "QRIS" }, NOW);
    expect((await getPublicOrder(db, publicToken))!.qrisImageUrl).toBe(`/api/gambar/${imgId}`);
  });
});

describe("toko tutup", () => {
  it("pesanan pembeli ditolak saat toko tutup", async () => {
    await setShopOpen(db, false, NOW);
    await expect(createOrder(db, input, NOW)).rejects.toThrow("Maaf kak, toko sedang tutup");
  });

  it("kasir tetap bisa membuat pesanan manual saat tutup", async () => {
    await setShopOpen(db, false, NOW);
    expect((await createOrder(db, { ...input, source: "KASIR" }, NOW)).number).toBe("#001");
  });

  it("pesanan pembeli diterima lagi setelah toko dibuka", async () => {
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

  it("pesanan publik berisi nomor WhatsApp toko, bukan nomor pembeli", async () => {
    await updateSettings(db, { whatsappNumber: "0811-2222-3333" });
    const { publicToken } = await createOrder(db, { ...input, customerPhone: "085339598383" }, NOW);
    const o = (await getPublicOrder(db, publicToken))!;
    expect(o.shopWhatsapp).toBe("6281122223333");
    expect(o.shopName).toBe("Biwell Shot");
    expect(o).not.toHaveProperty("customerPhone");
  });
});

describe("jadwal buka otomatis dan pesanan", () => {
  it("pesanan pembeli ditolak di luar jam buka", async () => {
    await updateSettings(db, { scheduleEnabled: true, openTime: "08:00", closeTime: "21:00" });
    const night = new Date("2026-11-17T22:00:00+08:00");
    await expect(createOrder(db, input, night)).rejects.toThrow("Maaf kak, toko sedang tutup");
    const noon = new Date("2026-11-17T12:00:00+08:00");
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

  it("pesanan WA ditolak bila toko belum mengisi nomor WhatsApp", async () => {
    await updateSettings(db, { whatsappNumber: "" });
    await expect(createOrder(db, waInput(), NOW)).rejects.toThrow("belum bisa menerima pesanan lewat WhatsApp");
  });

  it("pesanan WA bisa diambil atau diantar", async () => {
    const a = await createOrder(db, { ...waInput(), serviceType: "PICKUP" }, NOW);
    expect((await getOrderForAdmin(db, a.id)).serviceType).toBe("PICKUP");
    const b = await createOrder(db, { ...waInput(), serviceType: "DELIVERY", deliveryAddress: "Jl. Raya Ubud 1" }, NOW);
    expect((await getOrderForAdmin(db, b.id)).serviceType).toBe("DELIVERY");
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

  it("papan memuat pesanan hari sebelumnya yang belum beres, dan yang dilunasi hari ini", async () => {
    const KEMARIN = new Date("2026-11-16T04:00:00Z");
    const lama = await createOrder(db, { ...input, customerName: "Lama" }, KEMARIN);
    const batal = await createOrder(db, { ...input, customerName: "Batal" }, KEMARIN);
    await cancelOrder(db, batal.id);
    const selesai = await createOrder(db, { ...input, customerName: "Selesai" }, KEMARIN);
    await markOrderPaid(db, selesai.id, {}, KEMARIN);
    await markOrderDone(db, selesai.id);
    const names = async () => (await listOrdersForAdmin(db, { date: "2026-11-17" })).map((o) => o.customerName);
    expect(await names()).toEqual(["Lama"]);

    await markOrderPaid(db, lama.id, {}, NOW);
    await markOrderDone(db, lama.id);
    expect(await listOrdersForAdmin(db, { date: "2026-11-17" })).toMatchObject([{ customerName: "Lama", status: "SELESAI", businessDate: "2026-11-16" }]);
    expect(await listOrdersForAdmin(db, { date: "2026-11-18" })).toEqual([]);
  });

  it("pesanan biasa langsung muncul tanpa konfirmasi", async () => {
    await createOrder(db, input, NOW);
    expect(await listOrdersForAdmin(db, { date: "2026-11-17" })).toHaveLength(1);
  });
});
