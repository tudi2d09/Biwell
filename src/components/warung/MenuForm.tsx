"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import type { Unit } from "@/lib/units";
import { calculateMenuPrice } from "@/lib/pricing";
import { formatQuantity, formatRupiah } from "@/lib/money";
import { parseDecimal } from "@/lib/parse";
import { saveMenu } from "@/app/warung/(panel)/menu/actions";
import { shrinkFileInput } from "./resize-image";

export type IngredientOption = { id: number; name: string; unit: Unit; pricePerUnit: number };
export type MenuInitial = {
  id: number;
  name: string;
  category: string | null;
  description: string | null;
  imageUrl: string | null;
  imageId: string | null;
  active: boolean;
  marginPercent: number;
  composition: Array<{ ingredientId: number; quantity: number }>;
};

const field = "w-full rounded-xl border-2 border-garis bg-white px-3 py-2 focus:border-daun outline-none";

export function MenuForm({ ingredients, initial }: { ingredients: IngredientOption[]; initial?: MenuInitial }) {
  const [state, action, pending] = useActionState(saveMenu, {});
  const [name, setName] = useState(initial?.name ?? "");
  const [category, setCategory] = useState(initial?.category ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [active, setActive] = useState(initial?.active ?? true);
  const [margin, setMargin] = useState(String(initial?.marginPercent ?? 10).replace(".", ","));
  const [rows, setRows] = useState<Array<{ key: number; ingredientId: number | ""; quantity: string }>>(
    initial?.composition.map((c, i) => ({ key: i, ingredientId: c.ingredientId, quantity: String(c.quantity).replace(".", ",") })) ?? [
      { key: 0, ingredientId: "", quantity: "" },
    ],
  );
  const [preview, setPreview] = useState<string | null>(initial?.imageUrl ?? null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  // Foto yang sudah diperkecil disimpan di state agar tidak hilang saat server menolak simpan.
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
  const marginNumber = parseDecimal(margin);
  const breakdown = calculateMenuPrice(
    valid.map(({ ing, qty }) => ({ ingredientId: ing.id, name: ing.name, unit: ing.unit, quantity: qty, pricePerUnit: ing.pricePerUnit })),
    Number.isFinite(marginNumber) && marginNumber >= 0 ? marginNumber : 0,
  );
  const used = new Set(rows.map((r) => r.ingredientId));

  function update(key: number, patch: Partial<{ ingredientId: number | ""; quantity: string }>) {
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }

  return (
    <form action={submit} className="grid gap-5 lg:grid-cols-[1fr_22rem] lg:items-start">
      {initial && <input type="hidden" name="id" value={initial.id} />}
      <input type="hidden" name="imageId" value={initial?.imageId ?? ""} />
      <input type="hidden" name="composition" value={JSON.stringify(valid.map(({ ing, qty }) => ({ ingredientId: ing.id, quantity: qty })))} />

      <div className="grid gap-4">
        <label className="grid gap-1">
          <span className="font-semibold">Nama menu</span>
          <input name="name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={60} className={field} />
        </label>
        <label className="grid gap-1">
          <span className="font-semibold">Kategori</span>
          <input name="category" value={category} onChange={(e) => setCategory(e.target.value)} list="kategori" placeholder="Makanan, Minuman, …" maxLength={40} className={field} />
          <datalist id="kategori">
            <option value="Makanan" />
            <option value="Minuman" />
            <option value="Tambahan" />
          </datalist>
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
            placeholder="Contoh: Ayam bakar bumbu bali dengan sambal matah dan lalapan"
            className={field}
          />
          <span className="text-sm text-abu">Tampil di bawah nama menu untuk pembeli. {description.length}/200</span>
        </label>

        <div className="grid gap-2">
          <span className="font-semibold">Foto</span>
          <div className="flex items-center gap-4">
            {preview && !removePhoto ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="" className="h-24 w-24 rounded-xl object-cover border border-garis" />
            ) : (
              <span className="h-24 w-24 rounded-xl bg-daun-muda grid place-items-center text-sm text-daun">Tanpa foto</span>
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
              {initial?.imageId && (
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="removePhoto" checked={removePhoto} onChange={(e) => setRemovePhoto(e.target.checked)} />
                  Hapus foto
                </label>
              )}
            </span>
          </div>
          {photoError && <p className="text-sambal font-semibold">{photoError}</p>}
        </div>

        <fieldset className="grid gap-2">
          <legend className="font-semibold">Komposisi bahan per porsi</legend>
          {ingredients.length === 0 && (
            <p className="text-abu">
              Belum ada bahan. <Link href="/warung/stok" className="text-daun font-semibold underline">Tambahkan bahan di halaman Stok</Link> dulu.
            </p>
          )}
          {rows.map((r) => {
            const ing = r.ingredientId === "" ? undefined : byId.get(r.ingredientId);
            return (
              <div key={r.key} className="flex gap-2">
                <select
                  aria-label="Bahan"
                  value={r.ingredientId}
                  onChange={(e) => update(r.key, { ingredientId: e.target.value === "" ? "" : Number(e.target.value) })}
                  className={`${field} min-w-0 flex-1`}
                >
                  <option value="">Pilih bahan</option>
                  {ingredients.map((i) => (
                    <option key={i.id} value={i.id} disabled={used.has(i.id) && i.id !== r.ingredientId}>
                      {i.name}
                    </option>
                  ))}
                </select>
                <input
                  aria-label="Takaran"
                  inputMode="decimal"
                  value={r.quantity}
                  onChange={(e) => update(r.key, { quantity: e.target.value })}
                  placeholder="Takaran"
                  className="w-24 shrink-0 rounded-xl border-2 border-garis bg-white px-3 py-2 focus:border-daun outline-none"
                />
                <span className="w-12 self-center text-sm text-abu">{ing?.unit ?? ""}</span>
                <button
                  type="button"
                  aria-label="Hapus baris"
                  onClick={() => setRows((prev) => (prev.length > 1 ? prev.filter((x) => x.key !== r.key) : [{ key: Date.now(), ingredientId: "", quantity: "" }]))}
                  className="rounded-lg px-2 text-xl text-abu hover:text-sambal"
                >
                  ×
                </button>
              </div>
            );
          })}
          <button
            type="button"
            onClick={() => setRows((prev) => [...prev, { key: Date.now(), ingredientId: "", quantity: "" }])}
            className="justify-self-start rounded-xl border-2 border-dashed border-daun px-4 py-2 font-semibold text-daun"
          >
            Tambah bahan
          </button>
        </fieldset>

        <label className="flex items-center gap-3 font-semibold">
          <input type="checkbox" name="active" checked={active} onChange={(e) => setActive(e.target.checked)} className="h-5 w-5 accent-daun" />
          Tampilkan di menu pembeli
        </label>
      </div>

      <aside className="rounded-2xl bg-white border border-garis p-4 lg:sticky lg:top-4">
        <h2 className="font-bold">Rincian harga</h2>
        {breakdown.lines.length === 0 ? (
          <p className="mt-2 text-abu">Pilih bahan dan isi takarannya untuk melihat harga.</p>
        ) : (
          <table className="mt-2 w-full text-sm">
            <thead className="text-left text-abu">
              <tr>
                <th className="font-semibold py-1">Bahan</th>
                <th className="font-semibold text-right">Biaya</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {breakdown.lines.map((l) => (
                <tr key={l.ingredientId} className="border-t border-garis">
                  <td className="py-1.5">
                    {l.name}
                    <span className="block text-abu">
                      {formatQuantity(l.quantity)} {l.unit} × {formatRupiah(l.pricePerUnit)}
                    </span>
                  </td>
                  <td className="text-right">{formatRupiah(Math.round(l.cost))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <dl className="mt-3 grid grid-cols-[1fr_auto] items-center gap-y-2 border-t border-garis pt-3 tabular-nums">
          <dt className="font-semibold">HPP (harga pokok)</dt>
          <dd className="text-right font-semibold">{formatRupiah(Math.round(breakdown.hpp))}</dd>
          <dt>
            <label htmlFor="marginPercent" className="font-semibold">
              Margin
            </label>
            <span className="mt-1 flex items-center gap-1">
              <input
                id="marginPercent"
                name="marginPercent"
                inputMode="decimal"
                required
                value={margin}
                onChange={(e) => setMargin(e.target.value)}
                className="w-20 rounded-lg border-2 border-garis bg-white px-2 py-1 text-right focus:border-daun outline-none"
              />
              <span className="text-abu">% dari HPP</span>
            </span>
          </dt>
          <dd className="text-right">+ {formatRupiah(Math.round(breakdown.marginAmount))}</dd>
          <dt className="text-abu">Sebelum dibulatkan</dt>
          <dd className="text-right text-abu">{formatRupiah(Math.round(breakdown.priceBeforeRounding))}</dd>
          <dt className="text-lg font-bold">Harga jual</dt>
          <dd className="text-right text-2xl font-extrabold">{formatRupiah(breakdown.price)}</dd>
        </dl>
        <p className="mt-1 text-xs text-abu">
          Harga jual = HPP + margin, dibulatkan ke atas ke kelipatan Rp1.000. HPP ikut berubah otomatis saat harga bahan diubah di Stok.
        </p>

        {state.error && (
          <p role="alert" className="mt-4 rounded-xl bg-sambal-muda px-3 py-2 font-semibold text-sambal">
            {state.error}
          </p>
        )}
        <div className="mt-4 flex gap-2">
          <Link href="/warung/menu" className="rounded-xl border-2 border-garis px-4 py-3 font-semibold">
            Batal
          </Link>
          <button disabled={pending || shrinking} className="flex-1 rounded-xl bg-daun px-4 py-3 font-bold text-white disabled:opacity-60">
            {shrinking ? "Memproses foto…" : pending ? "Menyimpan…" : initial ? "Simpan menu" : "Tambah menu"}
          </button>
        </div>
      </aside>
    </form>
  );
}
