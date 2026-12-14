"use client";

import { useActionState, useCallback, useEffect, useState } from "react";
import type { Ingredient } from "@/db/schema";
import { UNITS, type Unit } from "@/lib/units";
import { formatQuantity, formatRupiah } from "@/lib/money";
import { parseDecimal } from "@/lib/parse";
import { unitPriceFromPurchase } from "@/lib/pricing";
import { changeStock, removeIngredient, saveIngredient } from "@/app/toko/(panel)/bahan/actions";
import { PlusIcon, TrashIcon } from "@/components/icons";
import { Message } from "./Message";
import { StockMeter } from "./StockMeter";

type Row = Ingredient & { isLow: boolean };

function IngredientForm({ initial, onDone }: { initial?: Row; onDone: () => void }) {
  const [state, action, pending] = useActionState(saveIngredient, {});
  const [unit, setUnit] = useState<Unit>(initial?.unit ?? "gram");
  // Field dikontrol agar isian tidak hilang saat server menolak (React mereset form setelah aksi).
  const num = (n: number | undefined) => (n === undefined ? "" : String(n).replace(".", ","));
  const [v, setV] = useState({
    name: initial?.name ?? "",
    stock: "",
    purchasePrice: num(initial?.purchasePrice),
    purchaseQty: num(initial?.purchaseQty),
    lowStockThreshold: num(initial?.lowStockThreshold),
  });
  const bind = (key: keyof typeof v) => ({
    name: key,
    value: v[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setV((prev) => ({ ...prev, [key]: e.target.value })),
  });
  useEffect(() => {
    if (state.at) onDone();
  }, [state.at, onDone]);
  const perUnit = unitPriceFromPurchase(parseDecimal(v.purchasePrice), parseDecimal(v.purchaseQty));
  return (
    <form action={action} className="muncul grid gap-4 sm:grid-cols-2">
      {initial && <input type="hidden" name="id" value={initial.id} />}
      <label className="sm:col-span-2">
        <span className="font-semibold">Nama bahan</span>
        <input {...bind("name")} required maxLength={60} className="isian" />
      </label>
      <label>
        <span className="font-semibold">Satuan</span>
        <select name="unit" value={unit} onChange={(e) => setUnit(e.target.value as Unit)} className="isian">
          {UNITS.map((u) => (
            <option key={u}>{u}</option>
          ))}
        </select>
      </label>
      {!initial && (
        <label>
          <span className="font-semibold">Stok awal ({unit})</span>
          <input {...bind("stock")} inputMode="decimal" required className="isian" />
        </label>
      )}
      <label className="sm:col-start-1">
        <span className="font-semibold">Harga beli (Rp)</span>
        <input {...bind("purchasePrice")} inputMode="decimal" required placeholder="45000" className="isian" />
      </label>
      <label>
        <span className="font-semibold">Isi / jumlah beli ({unit})</span>
        <input {...bind("purchaseQty")} inputMode="decimal" required placeholder="1000" className="isian" />
        <span className="mt-1.5 block text-[0.9375rem] text-kulit-muda">
          {perUnit > 0 ? `= ${formatRupiah(perUnit)} per ${unit}` : "Seperti di nota belanja: harga sekian untuk isi sekian."}
        </span>
      </label>
      <label className="sm:col-span-2">
        <span className="font-semibold">Batas peringatan stok ({unit})</span>
        <input {...bind("lowStockThreshold")} inputMode="decimal" required className="isian" />
        <span className="mt-1.5 block text-[0.9375rem] text-kulit-muda">Muncul peringatan restok saat stok sama atau di bawah angka ini.</span>
      </label>
      <div className="flex flex-wrap items-center gap-2.5 sm:col-span-2">
        <button disabled={pending} aria-busy={pending} className="tombol tombol-jeruk">
          {pending ? "Menyimpan…" : initial ? "Simpan perubahan" : "Tambah bahan"}
        </button>
        <button type="button" onClick={onDone} className="tombol tombol-garis">
          Batal
        </button>
        <Message state={state} />
      </div>
    </form>
  );
}

function StockForm({ row, mode, onDone }: { row: Row; mode: "tambah" | "koreksi"; onDone: () => void }) {
  const [state, action, pending] = useActionState(changeStock, {});
  const [amount, setAmount] = useState("");
  useEffect(() => {
    if (state.at) onDone();
  }, [state.at, onDone]);
  return (
    <form action={action} className="muncul mt-3 flex flex-wrap items-end gap-2.5">
      <input type="hidden" name="id" value={row.id} />
      <input type="hidden" name="mode" value={mode} />
      <label>
        <span className="font-semibold">{mode === "tambah" ? `Tambah berapa ${row.unit}?` : `Stok sebenarnya (${row.unit})`}</span>
        <input name="amount" value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" autoComplete="off" required autoFocus className="isian !w-40 text-right text-xl font-semibold tabular-nums" />
      </label>
      <button disabled={pending} aria-busy={pending} className="tombol tombol-jeruk">
        Simpan
      </button>
      <button type="button" onClick={onDone} className="tombol tombol-garis">
        Batal
      </button>
      <Message state={state} />
    </form>
  );
}

function DeleteForm({ row }: { row: Row }) {
  const [state, action, pending] = useActionState(removeIngredient, {});
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!confirm(`Hapus bahan ${row.name}?`)) e.preventDefault();
      }}
      className="contents"
    >
      <input type="hidden" name="id" value={row.id} />
      <button disabled={pending} aria-label={`Hapus ${row.name}`} className="grid h-11 w-11 place-items-center rounded-full text-kulit-muda transition-colors duration-200 hover:bg-sambal-muda hover:text-sambal">
        <TrashIcon />
      </button>
      {state.error && (
        <div className="basis-full">
          <Message state={state} />
        </div>
      )}
    </form>
  );
}

export function IngredientManager({ rows }: { rows: Row[] }) {
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<{ id: number; what: "ubah" | "tambah" | "koreksi" } | null>(null);
  const close = useCallback(() => setOpen(null), []);
  const closeAdding = useCallback(() => setAdding(false), []);

  return (
    <div className="toko-isi max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1>Bahan</h1>
        {!adding && (
          <button type="button" onClick={() => setAdding(true)} className="tombol tombol-jeruk">
            <PlusIcon /> Tambah bahan
          </button>
        )}
      </div>
      <p className="mt-2 max-w-prose text-kulit-muda">Harga bahan di sini dipakai untuk menghitung HPP per botol di Harga produk. Stok bahan berkurang otomatis saat produksi dicatat.</p>

      {adding && (
        <div className="panel panel-isi mt-6">
          <h2 className="mb-4">Bahan baru</h2>
          <IngredientForm onDone={closeAdding} />
        </div>
      )}

      {rows.length === 0 && !adding && <p className="py-12 text-center text-kulit-muda">Belum ada bahan. Tambahkan bahan seperti jahe, lemon, madu, botol, dan label.</p>}

      <ul className="mt-5 divide-y divide-kulit/12 border-t border-kulit/12">
        {rows.map((r) => {
          const editing = open?.id === r.id ? open.what : null;
          return (
            <li key={r.id} className="py-5">
              {editing === "ubah" ? (
                <IngredientForm initial={r} onDone={close} />
              ) : (
                <>
                  <div className="grid grid-cols-[1fr_auto] items-baseline gap-x-4">
                    <h2>{r.name}</h2>
                    <p className={`text-right text-2xl font-semibold tabular-nums tracking-tight ${r.isLow ? "text-sambal" : ""}`}>
                      {formatQuantity(r.stock)} <span className="text-base font-normal tracking-normal">{r.unit}</span>
                    </p>
                  </div>
                  <div className="my-2.5">
                    <StockMeter stock={r.stock} threshold={r.lowStockThreshold} isLow={r.isLow} />
                  </div>
                  <p className="text-[0.9375rem] text-kulit-muda">
                    {r.isLow && <strong className="font-semibold text-sambal">Menipis. </strong>}
                    Peringatan di {formatQuantity(r.lowStockThreshold)} {r.unit}. Harga {formatRupiah(r.pricePerUnit)} per {r.unit}, dari beli {formatRupiah(r.purchasePrice)} untuk{" "}
                    {formatQuantity(r.purchaseQty)} {r.unit}.
                  </p>
                  {editing ? (
                    <StockForm key={editing} row={r} mode={editing} onDone={close} />
                  ) : (
                    <div className="mt-3 flex flex-wrap items-center gap-x-1 gap-y-2">
                      <button type="button" onClick={() => setOpen({ id: r.id, what: "tambah" })} className="tombol tombol-garis tombol-kecil">
                        Tambah stok
                      </button>
                      <button type="button" onClick={() => setOpen({ id: r.id, what: "koreksi" })} className="tombol tombol-kecil !px-3">
                        Koreksi
                      </button>
                      <button type="button" onClick={() => setOpen({ id: r.id, what: "ubah" })} className="tombol tombol-kecil !px-3">
                        Ubah
                      </button>
                      <DeleteForm row={r} />
                    </div>
                  )}
                </>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
