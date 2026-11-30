"use client";

import { useActionState, useEffect, useState } from "react";
import { addProduction, correctStock, type ProductResult } from "@/app/toko/(panel)/produk/actions";
import { formatQuantity, formatRupiah } from "@/lib/money";
import { parseDecimal } from "@/lib/parse";

type Props = {
  stock: number;
  isLow: boolean;
  batchYield: number;
  batchCost: number;
  hasRecipe: boolean;
  history: Array<{ id: number; businessDate: string; batches: number; bottles: number; cost: number }>;
};

function Message({ state }: { state: ProductResult }) {
  if (state.error) return <p role="alert" className="font-semibold text-sambal">{state.error}</p>;
  if (state.ok) return <p role="status" className="font-semibold text-daun">{state.ok}</p>;
  return null;
}

function formatDate(d: string) {
  return new Date(`${d}T00:00:00Z`).toLocaleDateString("id-ID", { day: "numeric", month: "short", timeZone: "UTC" });
}

export function BottleStock({ stock, isLow, batchYield, batchCost, hasRecipe, history }: Props) {
  const [prodState, prodAction, prodPending] = useActionState(addProduction, {});
  const [fixState, fixAction, fixPending] = useActionState(correctStock, {});
  const [batches, setBatches] = useState("1");
  const [fixing, setFixing] = useState(false);
  const [fixValue, setFixValue] = useState("");
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- tutup form setelah koreksi tersimpan
    if (fixState.at) setFixing(false);
  }, [fixState.at]);

  const b = parseDecimal(batches);
  const bottles = b > 0 ? Math.round(b * batchYield) : 0;

  return (
    <section className="rounded-2xl bg-white border border-garis p-4">
      <div className="flex flex-wrap items-baseline gap-x-4">
        <h2 className="text-lg font-bold">Stok botol siap jual</h2>
        <span className={`ml-auto text-3xl font-extrabold tabular-nums ${isLow ? "text-sambal" : ""}`}>
          {stock} <span className="text-base font-semibold text-abu">botol</span>
        </span>
      </div>
      {isLow && <p className="text-sm font-semibold text-sambal">Stok menipis. Saatnya produksi lagi.</p>}
      <p className="mt-1 text-sm text-abu">Bertambah saat produksi dicatat, berkurang otomatis saat pesanan lunas.</p>

      {hasRecipe ? (
        <form action={prodAction} className="mt-4 flex flex-wrap items-end gap-2">
          <label className="grid gap-1">
            <span className="text-sm font-semibold">Catat produksi (batch)</span>
            <input
              name="batches"
              inputMode="decimal"
              value={batches}
              onChange={(e) => setBatches(e.target.value)}
              className="w-24 rounded-xl border-2 border-garis bg-white px-3 py-2 text-right focus:border-daun outline-none"
            />
          </label>
          <button disabled={prodPending || bottles < 1} className="rounded-xl bg-daun px-4 py-2.5 font-bold text-white disabled:opacity-60">
            {prodPending ? "Mencatat…" : `+ ${bottles} botol`}
          </button>
          <span className="pb-2 text-sm text-abu">biaya bahan {formatRupiah(Math.round(batchCost * (b > 0 ? b : 0)))}, stok bahan ikut berkurang</span>
        </form>
      ) : (
        <p className="mt-4 text-sm text-abu">Isi resep per batch di bawah dulu untuk bisa mencatat produksi.</p>
      )}
      <div className="mt-2">
        <Message state={prodState} />
      </div>

      {fixing ? (
        <form action={fixAction} className="mt-3 flex flex-wrap items-end gap-2">
          <label className="grid gap-1">
            <span className="text-sm font-semibold">Jumlah botol sebenarnya</span>
            <input
              name="stock"
              inputMode="numeric"
              autoFocus
              value={fixValue}
              onChange={(e) => setFixValue(e.target.value.replace(/\D/g, ""))}
              className="w-28 rounded-xl border-2 border-garis bg-white px-3 py-2 text-right"
            />
          </label>
          <button disabled={fixPending || fixValue === ""} className="rounded-xl bg-tinta px-4 py-2.5 font-bold text-white disabled:opacity-60">
            Simpan
          </button>
          <button type="button" onClick={() => setFixing(false)} className="rounded-xl border-2 border-garis px-4 py-2 font-semibold">
            Batal
          </button>
          <Message state={fixState} />
        </form>
      ) : (
        <button
          type="button"
          onClick={() => {
            setFixValue(String(Math.max(stock, 0)));
            setFixing(true);
          }}
          className="mt-3 rounded-lg px-3 py-1.5 text-sm font-semibold hover:bg-nasi"
        >
          Koreksi stok botol
        </button>
      )}

      {history.length > 0 && (
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer font-semibold">Riwayat produksi terakhir</summary>
          <ul className="mt-2 divide-y divide-garis tabular-nums">
            {history.map((h) => (
              <li key={h.id} className="flex justify-between py-1.5">
                <span>
                  {formatDate(h.businessDate)} · {formatQuantity(h.batches)} batch
                </span>
                <span>
                  +{h.bottles} botol · {formatRupiah(Math.round(h.cost))}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
