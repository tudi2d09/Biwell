import type { Unit } from "@/lib/units";
import { round2, roundUpToThousand } from "./money";

export type CompositionLine = {
  ingredientId: number;
  name: string;
  unit: Unit;
  quantity: number;
  pricePerUnit: number;
  marginPercent: number;
};

export type PriceBreakdown = {
  lines: Array<CompositionLine & { cost: number; withMargin: number }>;
  /** Jumlah harga bahan + margin, sebelum dibulatkan. */
  subtotal: number;
  /** Harga jual setelah dibulatkan ke atas ke kelipatan Rp1.000. */
  price: number;
};

/** Harga menu = Σ (takaran × harga per satuan × (1 + margin/100)), lalu dibulatkan ke atas ke Rp1.000. */
export function calculateMenuPrice(lines: CompositionLine[]): PriceBreakdown {
  const detailed = lines.map((l) => {
    const cost = round2(l.quantity * l.pricePerUnit);
    const withMargin = round2(cost * (1 + l.marginPercent / 100));
    return { ...l, cost, withMargin };
  });
  const subtotal = round2(detailed.reduce((sum, l) => sum + l.withMargin, 0));
  return { lines: detailed, subtotal, price: roundUpToThousand(subtotal) };
}

/** Menu tersedia bila punya bahan dan setiap bahan cukup untuk satu porsi. */
export function isMenuAvailable(lines: Array<{ quantity: number; stock: number }>): boolean {
  return lines.length > 0 && lines.every((l) => l.stock >= l.quantity);
}
