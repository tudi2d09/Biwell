import type { PaymentSummary } from "@/lib/report";
import { formatRupiah } from "@/lib/money";

/** Total Cash dan QRIS dipisah, plus total keseluruhan. */
export function PaymentSummaryCards({ summary }: { summary: PaymentSummary }) {
  const cards = [
    { label: "Total Cash diterima", value: summary.cash.total, count: summary.cash.count, tone: "bg-white" },
    { label: "Total QRIS diterima", value: summary.qris.total, count: summary.qris.count, tone: "bg-white" },
    { label: "Total keseluruhan", value: summary.grandTotal, count: summary.cash.count + summary.qris.count, tone: "bg-kunyit-muda" },
  ];
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {cards.map((c) => (
        <div key={c.label} className={`rounded-2xl border border-garis p-4 ${c.tone}`}>
          <p className="text-sm font-semibold text-abu">{c.label}</p>
          <p className="mt-1 text-2xl font-extrabold tabular-nums">{formatRupiah(c.value)}</p>
          <p className="text-sm text-abu">{c.count} transaksi</p>
        </div>
      ))}
    </div>
  );
}
