/** Isi pesanan yang sedang disusun: jumlah botol per produk, dan ukuran yang sedang diatur. */
export type Cart = {
  quantities: Record<number, number>;
  activeId: number;
  /** Jumlah sudah pernah diatur. Sebelum itu, mengganti ukuran hanya memindahkan satu botol awal. */
  touched: boolean;
};

export const startCart = (id: number): Cart => ({ quantities: { [id]: 1 }, activeId: id, touched: false });

export const quantityOf = (cart: Cart, id: number) => cart.quantities[id] ?? 0;

/** Pilih ukuran. Ukuran lain yang sudah diisi tetap ikut dipesan. */
export function pickSize(cart: Cart, id: number): Cart {
  return cart.touched ? { ...cart, activeId: id } : startCart(id);
}

/** Jumlah terkecil untuk ukuran yang sedang diatur: boleh 0 hanya bila ukuran lain sudah dipesan. */
export function minQuantity(cart: Cart): number {
  return Object.entries(cart.quantities).some(([id, n]) => Number(id) !== cart.activeId && n > 0) ? 0 : 1;
}

export function setQuantity(cart: Cart, quantity: number, max: number): Cart {
  const n = Math.max(minQuantity(cart), Math.min(max, Math.floor(quantity) || 0));
  return { ...cart, quantities: { ...cart.quantities, [cart.activeId]: n }, touched: true };
}

/** Baris pesanan yang jumlahnya lebih dari 0, sesuai urutan `products`. */
export function cartItems<P extends { id: number }>(cart: Cart, products: P[]): Array<{ product: P; quantity: number }> {
  return products.map((product) => ({ product, quantity: quantityOf(cart, product.id) })).filter((i) => i.quantity > 0);
}
