import type { Unit } from "@/lib/units";
import { round2, roundUpToThousand } from "./money";

export type CompositionLine = {
  ingredientId: number;
  name: string;
  unit: Unit;
  quantity: number;
  pricePerUnit: number;
};

export type PriceBreakdown = {
  /** Biaya tiap bahan = takaran × harga per satuan. */
  lines: Array<CompositionLine & { cost: number }>;
  /** HPP (harga pokok penjualan) = jumlah biaya semua bahan. */
  hpp: number;
  /** Margin menu dalam persen. */
  marginPercent: number;
  /** Margin dalam rupiah = HPP × margin%. */
  marginAmount: number;
  /** HPP + margin, sebelum dibulatkan. */
  priceBeforeRounding: number;
  /** Harga jual setelah dibulatkan ke atas ke kelipatan Rp1.000. */
  price: number;
};

/** Harga menu = HPP × (1 + margin menu / 100), lalu dibulatkan ke atas ke Rp1.000. */
export function calculateMenuPrice(lines: CompositionLine[], marginPercent: number): PriceBreakdown {
  const detailed = lines.map((l) => ({ ...l, cost: round2(l.quantity * l.pricePerUnit) }));
  const hpp = round2(detailed.reduce((sum, l) => sum + l.cost, 0));
  const marginAmount = round2((hpp * marginPercent) / 100);
  const priceBeforeRounding = round2(hpp + marginAmount);
  return { lines: detailed, hpp, marginPercent, marginAmount, priceBeforeRounding, price: roundUpToThousand(priceBeforeRounding) };
}

/** Menu tersedia bila punya bahan dan setiap bahan cukup untuk satu porsi. */
export function isMenuAvailable(lines: Array<{ quantity: number; stock: number }>): boolean {
  return lines.length > 0 && lines.every((l) => l.stock >= l.quantity);
}
