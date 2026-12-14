"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { UNITS, type Unit } from "@/lib/units";
import { calculateCost, calculateProfit, suggestPrice, unitPriceFromPurchase } from "@/lib/pricing";
import { formatNumber, formatQuantity, formatRupiah } from "@/lib/money";
import { parseDecimal } from "@/lib/parse";
import { defaultPhoto, sizeLabel } from "@/lib/sizes";
import { quickAddIngredient, saveProduct } from "@/app/toko/(panel)/produk/actions";
import { PlusIcon, TrashIcon } from "@/components/icons";
import { Message } from "./Message";
import { shrinkFileInput } from "./resize-image";
import { SplitBar } from "./SplitBar";

export type IngredientOption = { id: number; name: string; unit: Unit; pricePerUnit: number };
export type ProductInitial = {
  id: number;
  sizeMl: number;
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
    <div className="muncul panel panel-isi">
      <h2>Bahan baru</h2>
      {/* Form terpisah (bukan form produk) agar bisa disimpan sendiri. */}
      <form action={action} className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="sm:col-span-2">
          <span className="font-semibold">Nama bahan</span>
          <input {...bind("name")} required maxLength={60} placeholder="Contoh: Jahe merah, Botol 60 ml, Label" className="isian" />
        </label>
        <label>
          <span className="font-semibold">Harga beli (Rp)</span>
          <input {...bind("purchasePrice")} inputMode="decimal" required placeholder="45000" className="isian" />
        </label>
        <div>
          <span className="font-semibold">Isi / jumlah beli</span>
          <span className="flex gap-2">
            <input {...bind("purchaseQty")} aria-label="Isi" inputMode="decimal" required placeholder="1000" className="isian min-w-0 flex-1" />
            <select name="unit" aria-label="Satuan" value={unit} onChange={(e) => setUnit(e.target.value as Unit)} className="isian !w-28">
              {UNITS.map((u) => (
                <option key={u}>{u}</option>
              ))}
            </select>
          </span>
        </div>
        <p className="text-[0.9375rem] text-kulit-muda sm:col-span-2">
          {perUnit > 0 ? `= ${formatRupiah(perUnit)} per ${unit}` : "Contoh: jahe Rp45.000 untuk 1000 gram berarti Rp45 per gram."}
        </p>
        <div className="flex flex-wrap items-center gap-2.5 sm:col-span-2">
          <button disabled={pending} aria-busy={pending} className="tombol tombol-jeruk">
            {pending ? "Menyimpan…" : "Simpan bahan"}
          </button>
          <button type="button" onClick={onCancel} className="tombol tombol-garis">
            Batal
          </button>
          {state.error && <Message state={{ error: state.error }} />}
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
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
        <form id="produk" action={submit} className="grid grid-cols-[minmax(0,1fr)] gap-6">
          <input type="hidden" name="productId" value={initial.id} />
          <input type="hidden" name="imageId" value={initial.imageId ?? ""} />
          <input type="hidden" name="composition" value={JSON.stringify(valid.map(({ ing, qty }) => ({ ingredientId: ing.id, quantity: qty })))} />
          <input type="hidden" name="price" value={priceNumber} />
          <input type="hidden" name="lowStockThreshold" value={digits(lowStock)} />

          <section aria-labelledby="judul-resep" className="panel panel-isi">
            <h2 id="judul-resep">Resep botol {sizeLabel(initial.sizeMl)} per batch</h2>
            <p className="mt-1.5 text-kulit-muda">Isi bahan untuk satu kali produksi, lalu berapa botol yang dihasilkan. Botol, tutup, dan label juga dimasukkan sebagai bahan.</p>
            <label className="mt-4 flex flex-wrap items-center gap-3 font-semibold">
              Hasil per batch
              <input
                name="batchYield"
                inputMode="numeric"
                required
                value={batchYield}
                onChange={(e) => setBatchYield(e.target.value.replace(/\D/g, ""))}
                className="isian !mt-0 !w-24 text-right text-xl tabular-nums"
              />
              botol
            </label>

            <ul className="mt-4">
              {rows.map((r) => {
                const ing = r.ingredientId === "" ? undefined : byId.get(r.ingredientId);
                const line = cost.lines.find((l) => l.ingredientId === r.ingredientId);
                return (
                  <li key={r.key} className="grid grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-2 border-t border-kulit/12 py-3.5 sm:grid-cols-[minmax(0,1fr)_auto_6.5rem_auto]">
                    <select
                      aria-label="Bahan"
                      value={r.ingredientId}
                      onChange={(e) => {
                        if (e.target.value === "baru") return setAdding(true);
                        update(r.key, { ingredientId: e.target.value === "" ? "" : Number(e.target.value) });
                      }}
                      className="isian col-span-3 !mt-0 min-w-0 sm:col-span-1"
                    >
                      <option value="">Pilih bahan</option>
                      {ingredients.map((i) => (
                        <option key={i.id} value={i.id} disabled={used.has(i.id) && i.id !== r.ingredientId}>
                          {i.name} ({formatRupiah(i.pricePerUnit)}/{i.unit})
                        </option>
                      ))}
                      <option value="baru">+ Bahan baru…</option>
                    </select>
                    <span className="flex items-center gap-2">
                      <input
                        aria-label="Takaran per batch"
                        inputMode="decimal"
                        autoComplete="off"
                        value={r.quantity}
                        onChange={(e) => update(r.key, { quantity: e.target.value })}
                        placeholder="0"
                        className="isian !mt-0 !w-24 text-right tabular-nums"
                      />
                      <span className="w-10 text-kulit-muda">{ing?.unit ?? ""}</span>
                    </span>
                    <span className="text-right leading-snug tabular-nums">
                      {line && (
                        <>
                          <span className="block font-semibold">{rp(line.cost)}</span>
                          <span className="block text-[0.9375rem] text-kulit-muda">{rp(line.costPerBottle)}/botol</span>
                        </>
                      )}
                    </span>
                    <button
                      type="button"
                      aria-label={`Hapus ${ing?.name ?? "baris bahan"} dari resep`}
                      onClick={() => setRows((prev) => (prev.length > 1 ? prev.filter((x) => x.key !== r.key) : [{ key: Date.now(), ingredientId: "", quantity: "" }]))}
                      className="grid h-11 w-11 place-items-center rounded-full text-kulit-muda transition-colors duration-200 hover:bg-sambal-muda hover:text-sambal"
                    >
                      <TrashIcon />
                    </button>
                  </li>
                );
              })}
            </ul>
            <div className="flex flex-wrap gap-2.5 border-t border-kulit/12 pt-4">
              <button type="button" onClick={() => setRows((prev) => [...prev, { key: Date.now(), ingredientId: "", quantity: "" }])} className="tombol tombol-garis tombol-kecil">
                <PlusIcon /> Tambah baris
              </button>
              {!adding && (
                <button type="button" onClick={() => setAdding(true)} className="tombol tombol-kecil text-jeruk-tua">
                  Buat bahan baru
                </button>
              )}
            </div>
            <p className="mt-3 text-[0.9375rem] text-kulit-muda">
              Harga bahan bisa diperbarui kapan saja di{" "}
              <Link href="/toko/bahan" className="tautan">
                Bahan
              </Link>
              . HPP di sini ikut berubah otomatis.
            </p>
          </section>

          <section aria-labelledby="judul-tampilan" className="panel panel-isi grid gap-5">
            <h2 id="judul-tampilan">Tampilan untuk pembeli</h2>
            <label>
              <span className="font-semibold">Nama produk</span>
              <input name="name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={60} className="isian" />
            </label>
            <label>
              <span className="font-semibold">Deskripsi</span>
              <span className="text-kulit-muda"> (boleh dikosongkan)</span>
              <textarea
                name="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={200}
                rows={2}
                placeholder={`Contoh: Jahe, lemon, kunyit, dan madu. ${sizeLabel(initial.sizeMl)}.`}
                className="isian"
              />
            </label>
            <div className="flex items-center gap-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={preview && !removePhoto ? preview : defaultPhoto(initial.sizeMl)} alt="Foto produk" className="h-24 w-24 shrink-0 rounded-2xl object-cover ring-1 ring-kulit/15" />
              <div className="grid min-w-0 gap-1">
                <label className="grid gap-1.5">
                  <span className="font-semibold">Foto produk</span>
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
                    className="isian-berkas"
                  />
                </label>
                {initial.imageId && (
                  <label className="flex min-h-11 items-center gap-2.5">
                    <input type="checkbox" name="removePhoto" checked={removePhoto} onChange={(e) => setRemovePhoto(e.target.checked)} className="h-5 w-5 accent-jeruk-tua" />
                    Kembali ke foto bawaan
                  </label>
                )}
                {photoError && (
                  <p role="alert" className="font-semibold text-sambal">
                    {photoError}
                  </p>
                )}
              </div>
            </div>
            <label className="baris-saklar">
              Bisa dipesan pembeli online
              <input type="checkbox" role="switch" name="active" checked={active} onChange={(e) => setActive(e.target.checked)} className="saklar" />
            </label>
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
      </div>

      <aside aria-labelledby="judul-harga" className="panel panel-isi lg:sticky lg:top-9">
        <h2 id="judul-harga">Harga jual botol {sizeLabel(initial.sizeMl)}</h2>
        <label className="isian mt-3 flex items-baseline gap-2 focus-within:border-jeruk-tua focus-within:shadow-[0_0_0_3px_rgb(255_138_0/0.28)]">
          <span className="text-2xl text-kulit-muda">Rp</span>
          <input
            form="produk"
            inputMode="numeric"
            autoComplete="off"
            aria-label="Harga jual per botol (Rp)"
            value={price}
            onChange={(e) => setPrice(e.target.value.replace(/\D/g, "") ? formatNumber(digits(e.target.value)) : "")}
            placeholder="15.000"
            className="w-full min-w-0 bg-transparent font-tajam text-5xl font-bold tabular-nums tracking-tight outline-none"
          />
        </label>

        {cost.hpp > 0 && priceNumber > 0 && profit.profit >= 0 && (
          <div className="mt-4">
            <SplitBar parts={[cost.hpp, profit.profit]} />
          </div>
        )}
        <dl className="mt-4 grid grid-cols-[1fr_auto] gap-y-2 tabular-nums">
          <dt className="text-kulit-muda">Biaya bahan per batch</dt>
          <dd className="text-right">{rp(cost.batchCost)}</dd>
          <dt className="text-kulit-muda">Dibagi botol per batch</dt>
          <dd className="text-right">{yieldNumber || "belum diisi"}</dd>
          <dt className="font-semibold">
            <span aria-hidden className="kunci bg-grafik-tua" />
            HPP per botol
          </dt>
          <dd className="text-right text-lg font-semibold">{rp(cost.hpp)}</dd>
          <dt className="font-semibold">
            <span aria-hidden className="kunci bg-grafik" />
            Laba per botol
          </dt>
          <dd className={`text-right text-lg font-semibold ${profit.profit < 0 ? "text-sambal" : ""}`}>{rp(profit.profit)}</dd>
          <dt className="text-kulit-muda">Margin</dt>
          <dd className={`text-right ${profit.profit < 0 ? "text-sambal" : ""}`}>
            {profit.marginPercent === null ? "belum ada" : `${formatQuantity(Math.round(profit.marginPercent * 10) / 10)}%`}
          </dd>
        </dl>
        {priceNumber > 0 && profit.profit < 0 && <p className="kabar kabar-salah mt-3">Harga jual di bawah HPP, jualan ini rugi.</p>}

        <div className="mt-5 border-t border-kulit/12 pt-4">
          <label className="flex flex-wrap items-center gap-2">
            Saran harga untuk margin
            <input inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} aria-label="Target margin persen" className="isian !mt-0 !min-h-11 !w-16 !px-2.5 !py-1 text-right" />%
          </label>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <strong className="text-xl font-semibold tabular-nums">{suggested > 0 ? formatRupiah(suggested) : "Isi resep dulu"}</strong>
            {suggested > 0 && suggested !== priceNumber && (
              <button type="button" onClick={() => setPrice(formatNumber(suggested))} className="tombol tombol-garis tombol-kecil">
                Pakai harga ini
              </button>
            )}
          </div>
          <p className="mt-1 text-[0.9375rem] text-kulit-muda">Dibulatkan ke atas ke kelipatan Rp500.</p>
        </div>

        <label className="mt-4 flex flex-wrap items-center gap-2 border-t border-kulit/12 pt-4">
          Peringatan stok botol di
          <input
            form="produk"
            inputMode="numeric"
            value={lowStock}
            onChange={(e) => setLowStock(e.target.value.replace(/\D/g, ""))}
            aria-label="Batas peringatan stok botol"
            className="isian !mt-0 !min-h-11 !w-16 !px-2.5 !py-1 text-right"
          />
          botol
        </label>

        <div className="mt-5 grid gap-3">
          <Message state={pending ? {} : state} />
          <button form="produk" disabled={pending || shrinking} aria-busy={pending || shrinking} className="tombol tombol-jeruk w-full text-lg">
            {shrinking ? "Memproses foto…" : pending ? "Menyimpan…" : `Simpan botol ${sizeLabel(initial.sizeMl)}`}
          </button>
        </div>
      </aside>
    </div>
  );
}
