/** Nomor pesanan harian: 1 → "#001", 1000 → "#1000". */
export function formatOrderNumber(n: number): string {
  return `#${String(n).padStart(3, "0")}`;
}
