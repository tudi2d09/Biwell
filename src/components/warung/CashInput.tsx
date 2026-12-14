"use client";

import { formatNumber, formatRupiah } from "@/lib/money";

/** Angka rupiah dari isian bebas: "50.000" menjadi 50000. */
export function parseCash(text: string): number {
  return Number(text.replace(/\D/g, "")) || 0;
}

type Props = { total: number; value: string; onChange: (value: string) => void; name?: string; autoFocus?: boolean };

/** Uang tunai yang diterima, dengan pilihan cepat dan hitungan kembalian. */
export function CashInput({ total, value, onChange, name, autoFocus }: Props) {
  const amount = parseCash(value);
  const quick = [total, Math.ceil(total / 10000) * 10000, Math.ceil(total / 50000) * 50000, 100000].filter((v, i, a) => v >= total && a.indexOf(v) === i);
  return (
    <div>
      <label className="block">
        <span className="font-semibold">Uang diterima</span>
        <span className="text-kulit-muda"> (boleh dikosongkan)</span>
        <input
          name={name}
          autoFocus={autoFocus}
          autoComplete="off"
          inputMode="numeric"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={(amount > 0 && amount < total) || undefined}
          className="isian text-2xl font-semibold tabular-nums"
        />
      </label>
      <div className="mt-2.5 flex flex-wrap gap-2">
        {quick.map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={amount === v}
            onClick={() => onChange(String(v))}
            className="h-11 rounded-full px-4 font-semibold tabular-nums ring-1 ring-kulit/20 transition-colors duration-200 aria-pressed:bg-lemon aria-pressed:ring-jeruk-tua/40"
          >
            {v === total ? "Uang pas" : formatNumber(v)}
          </button>
        ))}
      </div>
      <p aria-live="polite" className={`text-xl font-semibold tabular-nums ${amount > 0 ? "mt-3" : ""} ${amount < total ? "text-sambal" : "text-hijau"}`}>
        {amount > 0 && (amount < total ? `Kurang ${formatRupiah(total - amount)}` : `Kembalian ${formatRupiah(amount - total)}`)}
      </p>
    </div>
  );
}
