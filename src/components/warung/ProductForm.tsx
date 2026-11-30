"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { UNITS, type Unit } from "@/lib/units";
import { calculateCost, calculateProfit, suggestPrice, unitPriceFromPurchase } from "@/lib/pricing";
import { formatNumber, formatQuantity, formatRupiah } from "@/lib/money";
import { parseDecimal } from "@/lib/parse";
import { quickAddIngredient, saveProduct } from "@/app/toko/(panel)/produk/actions";
import { shrinkFileInput } from "./resize-image";

export type IngredientOption = { id: number; name: string; unit: Unit; pricePerUnit: number };
export type ProductInitial = {
  name: string;
  description: string | null;
  imageUrl: string | null;
  imageId: string | null;
  active: boolean;
  price: number;
  batchYield: number;
  lowStockThreshold: number;
  composition: Array<{ ingredientId: number; quantity: number }>;
};

const field = "w-full rounded-xl border-2 border-garis bg-white px-3 py-2 focus:border-daun outline-none";
const digits = (s: string) => Number(s.replace(/\D/g, "")) || 0;
const rp = (n: number) => formatRupiah(Math.round(n));

function NewIngredient({ onAdded, onCancel }: { onAdded: (i: IngredientOption) => void; onCancel: () => void }) {
  const [state, action, pending] = useActionState(quickAddIngredient, {});
  const [unit, setUnit] = useState<Unit>("gram");
  const [v, setV] = useState({ name: "", purchasePrice: "", purchaseQty: "" });
  const bind = (key: keyof typeof v) => ({
    name: key,
    value: v[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setV((p) => ({ ...p, [key]: e.target.value })),
  });
  useEffect(() => {
    if (state.ingredient) onAdded(state.ingredient);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sekali per bahan baru
  }, [state.at]);
  const perUnit = unitPriceFromPurchase(parseDecimal(v.purchasePrice), parseDecimal(v.purchaseQty));
  return (
    <div className="rounded-2xl border-2 border-dashed border-daun bg-daun-muda/40 p-3">
      <p className="font-semibold">Bahan baru</p>
      {/* Form terpisah (bukan form produk) agar bisa disimpan sendiri. */}
      <form action={action} className="mt-2 grid gap-2 sm:grid-cols-2">
        <label className="grid gap-1 sm:col-span-2 text-sm font-semibold">
          Nama bahan
          <input {...bind("name")} required maxLength={60} placeholder="Contoh: Jahe merah, Botol 65 ml, Label" className={field} />
        </label>
        <label className="grid gap-1 text-sm font-semibold">
          Harga beli (Rp)
          <input {...bind("purchasePrice")} inputMode="decimal" required placeholder="45000" className={field} />
        </label>
        <div className="grid gap-1 text-sm font-semibold">
          Isi / jumlah beli
          <span className="flex gap-2">
            <input {...bind("purchaseQty")} aria-label="Isi" inputMode="decimal" required placeholder="1000" className={`${field} min-w-0`} />
            <select name="unit" aria-label="Satuan" value={unit} onChange={(e) => setUnit(e.target.value as Unit)} className={`${field} w-24`}>
              {UNITS.map((u) => (
                <option key={u}>{u}</option>
              ))}
            </select>
          </span>
        </div>
        <p className="text-sm text-abu sm:col-span-2">
          {perUnit > 0 ? `= ${formatRupiah(perUnit)} per ${unit}` : "Contoh: jahe Rp45.000 untuk 1000 gram → Rp45 per gram."}
        </p>
        <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
          <button disabled={pending} className="rounded-xl bg-daun px-4 py-2 font-bold text-white disabled:opacity-60">
            {pending ? "Menyimpan…" : "Simpan bahan"}
          </button>
          <button type="button" onClick={onCancel} className="rounded-xl border-2 border-garis bg-white px-4 py-2 font-semibold">
            Batal
          </button>
          {state.error && <span role="alert" className="font-semibold text-sambal">{state.error}</span>}
        </div>
      </form>
    </div>
  );
}

export function ProductForm({ ingredients: initialIngredients, initial }: { ingredients: IngredientOption[]; initial: ProductInitial }) {
  const [state, action, pending] = useActionState(saveProduct, {});
  const [ingredients, setIngredients] = useState(initialIngredients);
  const [name, setName] = useState(initial.name);
  const [description, setDescription] = useState(initial.description ?? "");
  const [active, setActive] = useState(initial.active);
  const [batchYield, setBatchYield] = useState(String(initial.batchYield));
  const [price, setPrice] = useState(initial.price ? formatNumber(initial.price) : "");
  const [lowStock, setLowStock] = useState(String(initial.lowStockThreshold));
  const [target, setTarget] = useState("60");
  const [adding, setAdding] = useState(false);
  const [rows, setRows] = useState<Array<{ key: number; ingredientId: number | ""; quantity: string }>>(
    initial.composition.length
      ? initial.composition.map((c, i) => ({ key: i, ingredientId: c.ingredientId, quantity: String(c.quantity).replace(".", ",") }))
      : [{ key: 0, ingredientId: "", quantity: "" }],
  );
  const [preview, setPreview] = useState<string | null>(initial.imageUrl);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [shrinking, setShrinking] = useState(false);
  const submit = (fd: FormData) => {
    if (photo) fd.set("photo", photo);
    return action(fd);
  };

  const byId = new Map(ingredients.map((i) => [i.id, i]));
  const valid = rows
    .map((r) => ({ ing: r.ingredientId === "" ? undefined : byId.get(r.ingredientId), qty: parseDecimal(r.quantity) }))
    .filter((r): r is { ing: IngredientOption; qty: number } => !!r.ing && r.qty > 0);
  const yieldNumber = digits(batchYield);
  const cost = calculateCost(
    valid.map(({ ing, qty }) => ({ ingredientId: ing.id, name: ing.name, unit: ing.unit, quantity: qty, pricePerUnit: ing.pricePerUnit })),
    yieldNumber,
  );
  const priceNumber = digits(price);
  const profit = calculateProfit(priceNumber, cost.hpp);
  const targetNumber = parseDecimal(target);
  const suggested = suggestPrice(cost.hpp, targetNumber);
  const used = new Set(rows.map((r) => r.ingredientId));

  function update(key: number, patch: Partial<{ ingredientId: number | ""; quantity: string }>) {
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_24rem] lg:items-start">
      <div className="grid gap-5">
        <form id="produk" action={submit} className="grid gap-4">
          <input type="hidden" name="imageId" value={initial.imageId ?? ""} />
          <input type="hidden" name="composition" value={JSON.stringify(valid.map(({ ing, qty }) => ({ ingredientId: ing.id, quantity: qty })))} />
          <input type="hidden" name="price" value={priceNumber} />
          <input type="hidden" name="lowStockThreshold" value={digits(lowStock)} />

          <section className="grid gap-4 rounded-2xl bg-white border border-garis p-4">
            <h2 className="text-lg font-bold">Produk</h2>
            <label className="grid gap-1">
              <span className="font-semibold">Nama produk</span>
              <input name="name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={60} className={field} />
            </label>
            <label className="grid gap-1">
              <span className="font-semibold">
                Deskripsi <span className="font-normal text-abu">(opsional)</span>
              </span>
              <textarea
                name="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={200}
                rows={2}
                placeholder="Contoh: Jahe, lemon, kunyit, dan madu. 65 ml, diminum sekali teguk."
                className={field}
              />
            </label>
            <div className="grid gap-2">
              <span className="font-semibold">Foto</span>
              <div className="flex items-center gap-4">
                {preview && !removePhoto ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={preview} alt="" className="h-24 w-24 rounded-xl object-cover border border-garis" />
                ) : (
                  <span className="grid h-24 w-24 place-items-center rounded-xl bg-daun-muda text-sm text-daun">Tanpa foto</span>
                )}
                <span className="grid gap-2">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
                      const el = e.currentTarget;
                      setPhotoError(null);
                      setShrinking(true);
                      try {
                        await shrinkFileInput(el);
                        const f = el.files?.[0];
                        if (f) {
                          setPhoto(f);
                          setPreview(URL.createObjectURL(f));
                          setRemovePhoto(false);
                        }
                      } catch {
                        el.value = "";
                        setPhoto(null);
                        setPhotoError("Foto tidak bisa dibaca. Coba foto lain.");
                      } finally {
                        setShrinking(false);
                      }
                    }}
                    className="text-sm"
                  />
                  {initial.imageId && (
                    <label className="flex items-center gap-2 text-sm">
                      <input type="checkbox" name="removePhoto" checked={removePhoto} onChange={(e) => setRemovePhoto(e.target.checked)} />
                      Hapus foto
                    </label>
                  )}
                </span>
              </div>
              {photoError && <p className="font-semibold text-sambal">{photoError}</p>}
            </div>
            <label className="flex items-center gap-3 font-semibold">
              <input type="checkbox" name="active" checked={active} onChange={(e) => setActive(e.target.checked)} className="h-5 w-5 accent-daun" />
              Bisa dipesan pembeli online
            </label>
          </section>

          <section className="grid gap-3 rounded-2xl bg-white border border-garis p-4">
            <div>
              <h2 className="text-lg font-bold">Resep per batch</h2>
              <p className="text-sm text-abu">Isi bahan untuk satu kali produksi, lalu berapa botol yang dihasilkan. Botol, tutup, dan label juga dimasukkan sebagai bahan.</p>
            </div>
            <label className="flex flex-wrap items-center gap-2">
              <span className="font-semibold">Satu batch menghasilkan</span>
              <input
                name="batchYield"
                inputMode="numeric"
                required
                value={batchYield}
                onChange={(e) => setBatchYield(e.target.value.replace(/\D/g, ""))}
                className="w-24 rounded-xl border-2 border-garis bg-white px-3 py-2 text-right font-bold focus:border-daun outline-none"
              />
              <span className="font-semibold">botol</span>
            </label>

            {rows.map((r) => {
              const ing = r.ingredientId === "" ? undefined : byId.get(r.ingredientId);
              const line = cost.lines.find((l) => l.ingredientId === r.ingredientId);
              return (
                <div key={r.key} className="grid grid-cols-[1fr_auto_auto] items-center gap-2 border-t border-garis pt-3 sm:grid-cols-[1fr_7rem_6.5rem_auto]">
                  <select
                    aria-label="Bahan"
                    value={r.ingredientId}
                    onChange={(e) => {
                      if (e.target.value === "baru") return setAdding(true);
                      update(r.key, { ingredientId: e.target.value === "" ? "" : Number(e.target.value) });
                    }}
                    className={`${field} col-span-3 min-w-0 sm:col-span-1`}
                  >
                    <option value="">Pilih bahan</option>
                    {ingredients.map((i) => (
                      <option key={i.id} value={i.id} disabled={used.has(i.id) && i.id !== r.ingredientId}>
                        {i.name} ({formatRupiah(i.pricePerUnit)}/{i.unit})
                      </option>
                    ))}
                    <option value="baru">+ Bahan baru…</option>
                  </select>
                  <span className="flex items-center gap-1">
                    <input
                      aria-label="Takaran per batch"
                      inputMode="decimal"
                      value={r.quantity}
                      onChange={(e) => update(r.key, { quantity: e.target.value })}
                      placeholder="Takaran"
                      className="w-20 rounded-xl border-2 border-garis bg-white px-2 py-2 text-right focus:border-daun outline-none"
                    />
                    <span className="w-9 text-sm text-abu">{ing?.unit ?? ""}</span>
                  </span>
                  <span className="text-right text-sm tabular-nums">
                    {line ? (
                      <>
                        <span className="block font-semibold">{rp(line.cost)}</span>
                        <span className="block text-abu">{rp(line.costPerBottle)}/btl</span>
                      </>
                    ) : (
                      <span className="text-abu">—</span>
                    )}
                  </span>
                  <button
                    type="button"
                    aria-label="Hapus baris"
                    onClick={() => setRows((prev) => (prev.length > 1 ? prev.filter((x) => x.key !== r.key) : [{ key: Date.now(), ingredientId: "", quantity: "" }]))}
                    className="justify-self-end rounded-lg px-2 text-xl text-abu hover:text-sambal"
                  >
                    ×
                  </button>
                </div>
              );
            })}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setRows((prev) => [...prev, { key: Date.now(), ingredientId: "", quantity: "" }])}
                className="rounded-xl border-2 border-dashed border-daun px-4 py-2 font-semibold text-daun"
              >
                Tambah baris bahan
              </button>
              {!adding && (
                <button type="button" onClick={() => setAdding(true)} className="rounded-xl px-4 py-2 font-semibold text-daun hover:bg-daun-muda">
                  + Bahan baru
                </button>
              )}
            </div>
          </section>
        </form>

        {adding && (
          <NewIngredient
            onCancel={() => setAdding(false)}
            onAdded={(i) => {
              setIngredients((prev) => [...prev, i].sort((a, b) => a.name.localeCompare(b.name, "id")));
              setRows((prev) => {
                const empty = prev.find((r) => r.ingredientId === "");
                return empty
                  ? prev.map((r) => (r.key === empty.key ? { ...r, ingredientId: i.id } : r))
                  : [...prev, { key: Date.now(), ingredientId: i.id, quantity: "" }];
              });
              setAdding(false);
            }}
          />
        )}
        <p className="text-sm text-abu">
          Harga bahan bisa diperbarui kapan saja di{" "}
          <Link href="/toko/bahan" className="font-semibold text-daun underline">
            Bahan
          </Link>
          . HPP di sini ikut berubah otomatis.
        </p>
      </div>

      <aside className="rounded-2xl bg-white border-2 border-daun p-4 lg:sticky lg:top-4">
        <h2 className="text-lg font-bold">Hitungan HPP</h2>
        <dl className="mt-3 grid grid-cols-[1fr_auto] items-center gap-y-2 tabular-nums">
          <dt>Biaya bahan per batch</dt>
          <dd className="text-right">{rp(cost.batchCost)}</dd>
          <dt>Botol per batch</dt>
          <dd className="text-right">÷ {yieldNumber || "—"}</dd>
          <dt className="text-lg font-bold">HPP per botol</dt>
          <dd className="text-right text-2xl font-extrabold">{rp(cost.hpp)}</dd>
        </dl>

        <div className="mt-4 border-t border-garis pt-4">
          <label className="grid gap-1">
            <span className="font-semibold">Harga jual per botol (Rp)</span>
            <input
              form="produk"
              inputMode="numeric"
              value={price}
              onChange={(e) => setPrice(e.target.value.replace(/\D/g, "") ? formatNumber(digits(e.target.value)) : "")}
              placeholder="15.000"
              className="w-full rounded-xl border-2 border-garis bg-white px-3 py-2 text-right text-2xl font-extrabold tabular-nums focus:border-daun outline-none"
            />
          </label>
          <dl className="mt-3 grid grid-cols-[1fr_auto] gap-y-1 tabular-nums">
            <dt>Laba per botol</dt>
            <dd className={`text-right font-bold ${profit.profit < 0 ? "text-sambal" : "text-daun"}`}>{rp(profit.profit)}</dd>
            <dt>Margin</dt>
            <dd className={`text-right font-bold ${profit.profit < 0 ? "text-sambal" : ""}`}>
              {profit.marginPercent === null ? "—" : `${formatQuantity(Math.round(profit.marginPercent * 10) / 10)}%`}
            </dd>
          </dl>
          {priceNumber > 0 && profit.profit < 0 && <p className="mt-2 font-semibold text-sambal">Harga jual di bawah HPP, jualan ini rugi.</p>}
        </div>

        <div className="mt-4 rounded-xl bg-nasi p-3 text-sm">
          <label className="flex flex-wrap items-center gap-2">
            Saran harga untuk margin
            <input
              inputMode="decimal"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              aria-label="Target margin persen"
              className="w-14 rounded-lg border-2 border-garis bg-white px-2 py-1 text-right"
            />
            %:
            <strong className="tabular-nums">{suggested > 0 ? formatRupiah(suggested) : "—"}</strong>
          </label>
          {suggested > 0 && suggested !== priceNumber && (
            <button type="button" onClick={() => setPrice(formatNumber(suggested))} className="mt-2 font-semibold text-daun underline">
              Pakai harga ini
            </button>
          )}
          <p className="mt-1 text-abu">Dibulatkan ke atas ke kelipatan Rp500.</p>
        </div>

        <label className="mt-4 flex flex-wrap items-center gap-2 text-sm">
          Peringatan stok botol di
          <input
            form="produk"
            inputMode="numeric"
            value={lowStock}
            onChange={(e) => setLowStock(e.target.value.replace(/\D/g, ""))}
            aria-label="Batas peringatan stok botol"
            className="w-16 rounded-lg border-2 border-garis bg-white px-2 py-1 text-right"
          />
          botol
        </label>

        {state.error && (
          <p role="alert" className="mt-4 rounded-xl bg-sambal-muda px-3 py-2 font-semibold text-sambal">
            {state.error}
          </p>
        )}
        {state.ok && !pending && (
          <p role="status" className="mt-4 rounded-xl bg-daun-muda px-3 py-2 font-semibold text-daun-tua">
            {state.ok}
          </p>
        )}
        <button form="produk" disabled={pending || shrinking} className="mt-4 w-full rounded-xl bg-daun px-4 py-3 font-bold text-white disabled:opacity-60">
          {shrinking ? "Memproses foto…" : pending ? "Menyimpan…" : "Simpan harga produk"}
        </button>
      </aside>
    </div>
  );
}
