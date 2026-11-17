/** Satuan bahan yang didukung. Dipakai di server dan klien (tanpa impor database). */
export const UNITS = ["gram", "kg", "ml", "liter", "butir", "pcs"] as const;
export type Unit = (typeof UNITS)[number];
