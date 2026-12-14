/** Ukuran botol yang dijual (ml), dari kecil ke besar. Baris produknya dibuat otomatis (src/server/product.ts). */
export const SIZES = [60, 100, 250] as const;

export type SizeMl = (typeof SIZES)[number];

const isSize = (n: number | null | undefined): n is SizeMl => SIZES.includes(n as SizeMl);

export const sizeLabel = (ml: number) => `${ml} ml`;

/** Nama bawaan satu ukuran. Bisa diubah di halaman Harga Produk. */
export const defaultProductName = (ml: number) => `Biwell Ginger Shot ${sizeLabel(ml)}`;

/** Nama produk untuk pesanan dan struk. Ukuran selalu tercantum, walau dihapus dari namanya. */
export function nameWithSize(name: string, ml: number): string {
  const clean = name.replace(/\s+/g, " ").trim();
  return new RegExp(`(^|\\D)${ml}\\s*ml\\b`, "i").test(clean) ? clean : `${clean} ${sizeLabel(ml)}`;
}

/** Gambar botol berlabel sesuai ukurannya. Ukuran tidak dikenal memakai gambar botol terkecil. */
export function bottleImage(ml: number | null | undefined, filled: boolean): string {
  return `/ui/botol-${filled ? "isi" : "kosong"}-${isSize(ml) ? ml : SIZES[0]}.webp`;
}

/** Foto bawaan bila belum ada foto unggahan. */
export function defaultPhoto(ml: number): string {
  return `/produk-${isSize(ml) ? ml : SIZES[0]}.webp`;
}

/** Tinggi gambar botol dibanding ukuran terbesar, supaya bedanya terlihat saat digambar berdampingan. */
export function bottleScale(ml: number | null | undefined): number {
  return { 60: 0.74, 100: 0.86, 250: 1 }[isSize(ml) ? ml : SIZES[0]];
}

/** Satu ukuran per botol, dari yang terkecil: [60, 60, 250]. Untuk menggambar botol satu per satu. */
export function expandBottles(items: Array<{ sizeMl: number | null; quantity: number }>): Array<number | null> {
  return [...items].sort((a, b) => (a.sizeMl ?? 0) - (b.sizeMl ?? 0)).flatMap((i) => Array<number | null>(i.quantity).fill(i.sizeMl));
}

/** Pilih paling banyak `max` botol yang mewakili semua ukuran, untuk gambar yang tempatnya terbatas. */
export function sampleBottles<T>(bottles: T[], max: number): T[] {
  if (bottles.length <= max) return bottles;
  return Array.from({ length: max }, (_, i) => bottles[Math.round((i * (bottles.length - 1)) / (max - 1))]);
}

/** Ringkasan pesanan: "2 × 60 ml, 1 × 250 ml". */
export function sizeSummary(items: Array<{ menuName?: string; sizeMl: number | null; quantity: number }>): string {
  return items.map((i) => `${i.quantity} × ${i.sizeMl ? sizeLabel(i.sizeMl) : (i.menuName ?? "botol")}`).join(", ");
}
