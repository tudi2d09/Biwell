"use client";

import { useActionState, useEffect, useState } from "react";
import type { Ingredient } from "@/db/schema";
import { UNITS, type Unit } from "@/lib/units";
import { formatQuantity, formatRupiah } from "@/lib/money";
import { parseDecimal } from "@/lib/parse";
import { unitPriceFromPurchase } from "@/lib/pricing";
import { changeStock, removeIngredient, saveIngredient, type FormResult } from "@/app/toko/(panel)/bahan/actions";

type Row = Ingredient & { isLow: boolean };

const input = "w-full rounded-xl border-2 border-garis bg-white px-3 py-2 focus:border-daun outline-none";

function Message({ state }: { state: FormResult }) {
  if (state.error) return <p role="alert" className="text-sambal font-semibold">{state.error}</p>;
  if (state.ok) return <p role="status" className="text-daun font-semibold">{state.ok}</p>;
  return null;
}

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
  return (
    <form action={action} className="grid gap-3 rounded-2xl bg-white border-2 border-daun p-4 sm:grid-cols-2">
      {initial && <input type="hidden" name="id" value={initial.id} />}
      <label className="grid gap-1 sm:col-span-2">
        <span className="font-semibold">Nama bahan</span>
        <input {...bind("name")} required maxLength={60} className={input} />
      </label>
      <label className="grid gap-1">
        <span className="font-semibold">Satuan</span>
        <select name="unit" value={unit} onChange={(e) => setUnit(e.target.value as Unit)} className={input}>
          {UNITS.map((u) => (
            <option key={u}>{u}</option>
          ))}
        </select>
      </label>
      {!initial && (
        <label className="grid gap-1">
          <span className="font-semibold">Stok awal ({unit})</span>
          <input {...bind("stock")} inputMode="decimal" required className={input} />
        </label>
      )}
      <label className="grid gap-1">
        <span className="font-semibold">Harga beli (Rp)</span>
        <input {...bind("purchasePrice")} inputMode="decimal" required placeholder="45000" className={input} />
      </label>
      <label className="grid gap-1">
        <span className="font-semibold">Isi / jumlah beli ({unit})</span>
        <input {...bind("purchaseQty")} inputMode="decimal" required placeholder="1000" className={input} />
        <span className="text-sm text-abu">
          {unitPriceFromPurchase(parseDecimal(v.purchasePrice), parseDecimal(v.purchaseQty)) > 0
            ? `= ${formatRupiah(unitPriceFromPurchase(parseDecimal(v.purchasePrice), parseDecimal(v.purchaseQty)))} per ${unit}`
            : "Seperti di nota belanja: harga sekian untuk isi sekian."}
        </span>
      </label>
      <label className="grid gap-1">
        <span className="font-semibold">Batas peringatan stok ({unit})</span>
        <input {...bind("lowStockThreshold")} inputMode="decimal" required className={input} />
        <span className="text-sm text-abu">Muncul peringatan restok saat stok sama atau di bawah angka ini.</span>
      </label>
      <div className="flex items-center gap-2 sm:col-span-2">
        <button disabled={pending} className="rounded-xl bg-daun px-5 py-2.5 font-bold text-white disabled:opacity-60">
          {initial ? "Simpan perubahan" : "Tambah bahan"}
        </button>
        <button type="button" onClick={onDone} className="rounded-xl border-2 border-garis px-4 py-2 font-semibold">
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
    <form action={action} className="mt-3 flex flex-wrap items-end gap-2">
      <input type="hidden" name="id" value={row.id} />
      <input type="hidden" name="mode" value={mode} />
      <label className="grid gap-1">
        <span className="text-sm font-semibold">{mode === "tambah" ? `Tambah berapa ${row.unit}?` : `Stok sebenarnya (${row.unit})`}</span>
        <input name="amount" value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" required autoFocus className={`${input} w-40`} />
      </label>
      <button disabled={pending} className="rounded-xl bg-daun px-4 py-2.5 font-bold text-white disabled:opacity-60">
        Simpan
      </button>
      <button type="button" onClick={onDone} className="rounded-xl border-2 border-garis px-4 py-2 font-semibold">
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
      <button disabled={pending} className="rounded-lg px-3 py-1.5 text-sm font-semibold text-sambal hover:bg-sambal-muda">
        Hapus
      </button>
      {state.error && <p role="alert" className="basis-full text-sambal font-semibold">{state.error}</p>}
    </form>
  );
}

export function IngredientManager({ rows }: { rows: Row[] }) {
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<{ id: number; what: "ubah" | "tambah" | "koreksi" } | null>(null);
  const close = () => setOpen(null);

  return (
    <div className="px-4 py-4">
      <div className="flex items-center gap-3">
        <h1 className="text-2xl font-extrabold tracking-tight">Bahan</h1>
        {!adding && (
          <button onClick={() => setAdding(true)} className="ml-auto rounded-xl bg-daun px-4 py-2 font-bold text-white">
            Tambah bahan
          </button>
        )}
      </div>
      <p className="mt-1 text-abu">Harga bahan di sini dipakai untuk menghitung HPP per botol di Harga Produk. Stok bahan berkurang otomatis saat produksi dicatat.</p>

      {adding && (
        <div className="mt-4">
          <IngredientForm onDone={() => setAdding(false)} />
        </div>
      )}

      {rows.length === 0 && !adding && <p className="mt-10 text-center text-abu">Belum ada bahan. Tambahkan bahan seperti jahe, lemon, madu, botol, dan label.</p>}

      <ul className="mt-4 grid gap-3">
        {rows.map((r) => (
          <li key={r.id} className={`rounded-2xl bg-white border-2 p-4 ${r.isLow ? "border-sambal" : "border-garis"}`}>
            {open?.id === r.id && open.what === "ubah" ? (
              <IngredientForm initial={r} onDone={close} />
            ) : (
              <>
                <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                  <span className="text-lg font-bold">{r.name}</span>
                  {r.isLow && <span className="rounded bg-sambal px-2 text-sm font-bold text-white">Menipis</span>}
                  <span className="ml-auto text-xl font-extrabold tabular-nums">
                    {formatQuantity(r.stock)} <span className="text-base font-semibold text-abu">{r.unit}</span>
                  </span>
                </div>
                <p className="mt-1 text-sm text-abu">
                  Beli {formatRupiah(r.purchasePrice)} / {formatQuantity(r.purchaseQty)} {r.unit} = {formatRupiah(r.pricePerUnit)} per {r.unit}, peringatan di{" "}
                  {formatQuantity(r.lowStockThreshold)} {r.unit}
                </p>
                {open?.id === r.id && open.what !== "ubah" ? (
                  <StockForm row={r} mode={open.what} onDone={close} />
                ) : (
                  <div className="mt-3 flex flex-wrap gap-1">
                    <button onClick={() => setOpen({ id: r.id, what: "tambah" })} className="rounded-lg bg-daun-muda px-3 py-1.5 text-sm font-bold text-daun-tua">
                      Tambah stok
                    </button>
                    <button onClick={() => setOpen({ id: r.id, what: "koreksi" })} className="rounded-lg px-3 py-1.5 text-sm font-semibold hover:bg-nasi">
                      Koreksi stok
                    </button>
                    <button onClick={() => setOpen({ id: r.id, what: "ubah" })} className="rounded-lg px-3 py-1.5 text-sm font-semibold hover:bg-nasi">
                      Ubah
                    </button>
                    <DeleteForm row={r} />
                  </div>
                )}
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
