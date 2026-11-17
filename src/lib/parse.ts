/** Baca angka dari input pengguna; koma diterima sebagai pemisah desimal ("1,5" → 1.5). */
export function parseDecimal(value: FormDataEntryValue | string | null | undefined): number {
  const s = String(value ?? "").trim().replace(",", ".");
  if (s === "" || !/^-?\d+(\.\d+)?$/.test(s)) return NaN;
  return Number(s);
}
