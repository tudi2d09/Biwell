/** Skala takaran: penuh berarti stok empat kali batas peringatan, jadi garis batas selalu di seperempat. */
const FULL = 4;

/** Seberapa penuh stok, 0 sampai 1. Tanpa batas peringatan, ada stok berarti penuh. */
export function stockLevel(stock: number, threshold: number): number {
  if (stock <= 0) return 0;
  return threshold > 0 ? Math.min(1, stock / (threshold * FULL)) : 1;
}

/** Garis takaran stok. Angkanya selalu ditulis di sebelahnya, jadi garis ini hanya hiasan. */
export function StockMeter({ stock, threshold, isLow }: { stock: number; threshold: number; isLow: boolean }) {
  return (
    <div aria-hidden data-menipis={isLow || undefined} className="takaran">
      <span style={{ width: `${stockLevel(stock, threshold) * 100}%` }} />
      {threshold > 0 && <i style={{ left: `${100 / FULL}%` }} />}
    </div>
  );
}
