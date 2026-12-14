"use client";

import { useActionState, useEffect, useState } from "react";
import { addProduction, correctStock } from "@/app/toko/(panel)/produk/actions";
import { Bottle } from "@/components/Bottle";
import { ChevronIcon, PlusIcon } from "@/components/icons";
import { formatDay } from "@/lib/dates";
import { formatQuantity, formatRupiah } from "@/lib/money";
import { parseDecimal } from "@/lib/parse";
import { sizeLabel } from "@/lib/sizes";
import { Message } from "./Message";
import { stockLevel } from "./StockMeter";

type Props = {
  productId: number;
  sizeMl: number;
  stock: number;
  isLow: boolean;
  lowStockThreshold: number;
  batchYield: number;
  batchCost: number;
  hasRecipe: boolean;
  history: Array<{ id: number; businessDate: string; batches: number; bottles: number; cost: number }>;
};

export function BottleStock({ productId, sizeMl, stock, isLow, lowStockThreshold, batchYield, batchCost, hasRecipe, history }: Props) {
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
    <section aria-labelledby="judul-stok" className="panel panel-isi grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-7 sm:gap-x-10">
      {/* Isi botol mengikuti stok. Garis putus-putus menandai batas peringatan. */}
      <div aria-hidden className="stok-botol max-sm:!w-[68px] sm:row-span-2">
        <Bottle level={stockLevel(stock, lowStockThreshold)} sizeMl={sizeMl} />
        {lowStockThreshold > 0 && <span className="stok-batas" style={{ top: `${96 - stockLevel(lowStockThreshold, lowStockThreshold) * 72}%` }} />}
      </div>

      <div className="max-sm:self-center">
        <h2 id="judul-stok">Stok botol {sizeLabel(sizeMl)} siap jual</h2>
        <p className={`mt-1 font-tajam text-6xl font-bold leading-none tabular-nums tracking-tight sm:text-7xl ${isLow ? "text-sambal" : ""}`}>{stock}</p>
      </div>

      <div className="max-sm:col-span-2 max-sm:mt-4">
        <p className="text-kulit-muda sm:mt-2">
          {isLow ? <strong className="font-semibold text-sambal">Menipis, saatnya produksi lagi.</strong> : `Peringatan muncul di ${lowStockThreshold} botol.`} Bertambah saat produksi dicatat, berkurang
          otomatis saat pesanan lunas.
        </p>

        {hasRecipe ? (
          <form action={prodAction} className="mt-5 flex flex-wrap items-end gap-2.5">
            <input type="hidden" name="productId" value={productId} />
            <label>
              <span className="font-semibold">Produksi (batch)</span>
              <input name="batches" inputMode="decimal" autoComplete="off" value={batches} onChange={(e) => setBatches(e.target.value)} className="isian w-28 text-right text-xl font-semibold tabular-nums" />
            </label>
            <button disabled={prodPending || bottles < 1} aria-busy={prodPending} className="tombol tombol-jeruk">
              <PlusIcon /> {prodPending ? "Mencatat…" : `Catat ${bottles} botol`}
            </button>
            <span className="basis-full text-[0.9375rem] text-kulit-muda">
              Biaya bahan {formatRupiah(Math.round(batchCost * (b > 0 ? b : 0)))}. Stok bahan ikut berkurang.
            </span>
          </form>
        ) : (
          <p className="mt-4 font-semibold">Isi resep per batch di bawah dulu untuk bisa mencatat produksi.</p>
        )}
        <div className="mt-3 empty:hidden">
          <Message state={prodState} />
        </div>

        {fixing ? (
          <form action={fixAction} className="muncul mt-3 flex flex-wrap items-end gap-2.5 border-t border-kulit/12 pt-4">
            <input type="hidden" name="productId" value={productId} />
            <label>
              <span className="font-semibold">Jumlah botol sebenarnya</span>
              <input
                name="stock"
                inputMode="numeric"
                autoComplete="off"
                autoFocus
                value={fixValue}
                onChange={(e) => setFixValue(e.target.value.replace(/\D/g, ""))}
                className="isian w-32 text-right text-xl font-semibold tabular-nums"
              />
            </label>
            <button disabled={fixPending || fixValue === ""} aria-busy={fixPending} className="tombol tombol-jeruk">
              Simpan
            </button>
            <button type="button" onClick={() => setFixing(false)} className="tombol tombol-garis">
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
            className="tautan mt-1"
          >
            Koreksi stok botol
          </button>
        )}

        {history.length > 0 && (
          <details className="group mt-1 border-t border-kulit/12">
            <summary className="flex min-h-12 list-none items-center justify-between font-semibold [&::-webkit-details-marker]:hidden">
              Riwayat produksi terakhir
              <ChevronIcon className="h-5 w-5 transition-transform duration-200 group-open:rotate-180" />
            </summary>
            <ul className="divide-y divide-kulit/12 tabular-nums">
              {history.map((h) => (
                <li key={h.id} className="flex items-baseline justify-between gap-3 py-2.5">
                  <span>
                    {formatDay(h.businessDate, "pendek")}
                    <span className="block text-[0.9375rem] text-kulit-muda">{formatQuantity(h.batches)} batch</span>
                  </span>
                  <span className="text-right">
                    <strong className="font-semibold">+{h.bottles} botol</strong>
                    <span className="block text-[0.9375rem] text-kulit-muda">{formatRupiah(Math.round(h.cost))}</span>
                  </span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </section>
  );
}
