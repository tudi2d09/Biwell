import { describe, expect, it } from "vitest";
import { validateBuyer } from "./buyer-form";
import { INVALID_WA_NUMBER } from "./whatsapp";

const ok = { customerName: "Ayu", customerPhone: "0812 3456 7890", deliveryAddress: "Jl. Raya Ubud 1" };

describe("validateBuyer", () => {
  it("ambil di toko cukup dengan nama", () => {
    expect(validateBuyer({ customerName: "Ayu", customerPhone: "", deliveryAddress: "" }, "PICKUP")).toEqual({});
  });

  it("diantar wajib nomor WhatsApp dan alamat", () => {
    expect(validateBuyer(ok, "DELIVERY")).toEqual({});
    expect(Object.keys(validateBuyer({ ...ok, customerPhone: " ", deliveryAddress: " " }, "DELIVERY"))).toEqual(["customerPhone", "deliveryAddress"]);
  });

  it("nama kosong atau hanya spasi ditolak", () => {
    expect(validateBuyer({ ...ok, customerName: "  " }, "PICKUP").customerName).toBeTruthy();
  });

  it("nomor yang diisi tetapi salah ditolak walau ambil di toko", () => {
    expect(validateBuyer({ ...ok, customerPhone: "123" }, "PICKUP").customerPhone).toBe(INVALID_WA_NUMBER);
  });
});
