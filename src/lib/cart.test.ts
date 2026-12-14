import { describe, expect, it } from "vitest";
import { cartItems, minQuantity, pickSize, setQuantity, startCart } from "./cart";

const products = [{ id: 1 }, { id: 2 }, { id: 3 }];
const items = (cart: Parameters<typeof cartItems>[0]) => cartItems(cart, products).map((i) => [i.product.id, i.quantity]);

describe("isi pesanan beberapa ukuran", () => {
  it("mengganti ukuran sebelum mengatur jumlah hanya memindahkan satu botol awal", () => {
    expect(items(pickSize(startCart(2), 3))).toEqual([[3, 1]]);
  });

  it("setelah jumlah diatur, ukuran lain ditambahkan ke pesanan yang sama", () => {
    let cart = setQuantity(startCart(1), 2, 99);
    cart = pickSize(cart, 3);
    expect(items(cart)).toEqual([[1, 2]]);
    cart = setQuantity(cart, 1, 99);
    expect(items(cart)).toEqual([[1, 2], [3, 1]]);
  });

  it("pesanan tidak pernah kosong: 0 hanya boleh bila ukuran lain terisi", () => {
    expect(items(setQuantity(startCart(1), 0, 99))).toEqual([[1, 1]]);
    let cart = setQuantity(pickSize(setQuantity(startCart(1), 2, 99), 2), 4, 99);
    expect(minQuantity(cart)).toBe(0);
    cart = setQuantity(cart, 0, 99);
    expect(items(cart)).toEqual([[1, 2]]);
  });

  it("dibatasi stok, dan angka tidak valid dianggap paling kecil", () => {
    expect(items(setQuantity(startCart(1), 50, 8))).toEqual([[1, 8]]);
    expect(items(setQuantity(startCart(1), Number.NaN, 8))).toEqual([[1, 1]]);
  });
});
