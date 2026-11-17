const numberFormat = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });

/** Angka dengan pemisah ribuan titik, tanpa "Rp" (contoh: 27.000). */
export function formatNumber(n: number): string {
  return numberFormat.format(n);
}

const quantityFormat = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 3 });

/** Jumlah stok/takaran, sampai 3 desimal (contoh: 1,5 atau -100). */
export function formatQuantity(n: number): string {
  return quantityFormat.format(n);
}

/** Contoh: 27000 → "Rp27.000". */
export function formatRupiah(n: number): string {
  return `Rp${formatNumber(n)}`;
}

/** Bulatkan ke 2 desimal untuk membuang noise floating point. */
export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Bulatkan ke atas ke kelipatan Rp1.000 (15.100 → 16.000; 15.000 tetap). */
export function roundUpToThousand(n: number): number {
  return Math.ceil(round2(n) / 1000) * 1000;
}
