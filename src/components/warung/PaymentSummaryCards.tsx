import type { PaymentSummary } from "@/lib/report";
import { formatRupiah } from "@/lib/money";
import { SplitBar } from "./SplitBar";

/** Uang masuk: total keseluruhan, lalu Cash dan QRIS dipisah. */
export function PaymentSummaryCards({ summary }: { summary: PaymentSummary }) {
  const parts = [
    { label: "Cash", color: "bg-grafik-tua", ...summary.cash },
    { label: "QRIS", color: "bg-grafik", ...summary.qris },
  ];
  return (
    <div>
      <p className="font-tajam text-4xl font-bold tabular-nums tracking-tight">{formatRupiah(summary.grandTotal)}</p>
      <p className="text-kulit-muda">{summary.cash.count + summary.qris.count} transaksi</p>
      {summary.grandTotal > 0 && (
        <div className="mt-4">
          <SplitBar parts={[summary.cash.total, summary.qris.total]} />
        </div>
      )}
      <dl className="mt-3 grid grid-cols-2 gap-4">
        {parts.map((p) => (
          <div key={p.label}>
            <dt className="font-semibold">
              <span aria-hidden className={`kunci ${p.color}`} />
              {p.label}
            </dt>
            <dd className="text-xl font-semibold tabular-nums tracking-tight">{formatRupiah(p.total)}</dd>
            <dd className="text-[0.9375rem] text-kulit-muda">{p.count} transaksi</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
