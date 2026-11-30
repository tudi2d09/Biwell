import type { Unit } from "@/lib/units";
import { round2 } from "./money";

export type CompositionLine = {
  ingredientId: number;
  name: string;
  unit: Unit;
  /** Takaran untuk satu batch. */
  quantity: number;
  pricePerUnit: number;
};

export type CostBreakdown = {
  /** Biaya tiap bahan per batch = takaran × harga per satuan, dan bagiannya per botol. */
  lines: Array<CompositionLine & { cost: number; costPerBottle: number }>;
  /** Biaya bahan satu batch. */
  batchCost: number;
  /** Botol yang dihasilkan satu batch. */
  batchYield: number;
  /** HPP (harga pokok penjualan) per botol = biaya batch ÷ botol per batch. */
  hpp: number;
};

/** HPP per botol dari resep satu batch. */
export function calculateCost(lines: CompositionLine[], batchYield: number): CostBreakdown {
  const yieldSafe = Number.isFinite(batchYield) && batchYield > 0 ? batchYield : 1;
  const detailed = lines.map((l) => {
    const cost = round2(l.quantity * l.pricePerUnit);
    return { ...l, cost, costPerBottle: round2(cost / yieldSafe) };
  });
  const batchCost = round2(detailed.reduce((sum, l) => sum + l.cost, 0));
  return { lines: detailed, batchCost, batchYield: yieldSafe, hpp: round2(batchCost / yieldSafe) };
}

export type Profit = {
  /** Laba kotor per botol = harga jual − HPP. */
  profit: number;
  /** Margin = laba ÷ harga jual (%). null bila harga jual 0. */
  marginPercent: number | null;
};

export function calculateProfit(price: number, hpp: number): Profit {
  const profit = round2(price - hpp);
  return { profit, marginPercent: price > 0 ? round2((profit / price) * 100) : null };
}

/**
 * Harga jual saran agar margin (laba ÷ harga jual) mencapai target,
 * dibulatkan ke atas ke kelipatan Rp500.
 */
export function suggestPrice(hpp: number, targetMarginPercent: number): number {
  if (!(targetMarginPercent >= 0 && targetMarginPercent < 100) || !(hpp > 0)) return 0;
  const raw = hpp / (1 - targetMarginPercent / 100);
  return Math.ceil(round2(raw) / 500) * 500;
}

/** Harga per satuan dari nota belanja: harga beli ÷ isi. */
export function unitPriceFromPurchase(purchasePrice: number, purchaseQty: number): number {
  if (!(purchaseQty > 0)) return 0;
  return Math.round((purchasePrice / purchaseQty) * 10000) / 10000;
}
