"use client";

import { useActionState, useRef, useState } from "react";
import type { OrderFormState } from "@/components/OrderForm";
import { validateBuyer, type BuyerErrors, type BuyerFields } from "@/lib/buyer-form";
import { formatRupiah } from "@/lib/money";
import { SERVICE_LABEL, type ServiceType } from "@/lib/service";
import type { PublicProduct } from "@/server/product";
import { BottleShelf } from "./BottleShelf";
import { MinusIcon, PlusIcon } from "./icons";

const QUICK = [1, 3, 5, 7, 10];
const MAX = 99;
const FIELD_ORDER: Array<keyof BuyerFields> = ["customerName", "customerPhone", "deliveryAddress"];

type Props = {
  product: PublicProduct;
  /** Toko punya nomor WhatsApp: pesanan antar dikonfirmasi lewat WhatsApp (ongkir dibicarakan di chat). */
  shopHasWhatsapp: boolean;
  action: (prev: OrderFormState, formData: FormData) => Promise<OrderFormState>;
};

/** Form pemesanan pembeli. Kasir memakai components/OrderForm.tsx. */
export function BuyerOrderForm({ product, shopHasWhatsapp, action }: Props) {
  const maxQty = Math.max(1, Math.min(MAX, product.stock));
  const [qty, setQty] = useState(1);
  const [serviceType, setServiceType] = useState<ServiceType>("PICKUP");
  const [payment, setPayment] = useState<"CASH" | "QRIS">("QRIS");
  // Field dikontrol agar tidak terhapus saat server menolak pesanan (React mereset form setelah aksi).
  const [fields, setFields] = useState<BuyerFields>({ customerName: "", customerPhone: "", deliveryAddress: "" });
  const [note, setNote] = useState("");
  const [noteOpen, setNoteOpen] = useState(false);
  const [errors, setErrors] = useState<BuyerErrors>({});
  const [state, formAction, pending] = useActionState(action, {});
  const formRef = useRef<HTMLFormElement>(null);

  const total = product.price * qty;
  const delivery = serviceType === "DELIVERY";
  const viaWhatsapp = delivery && shopHasWhatsapp;

  function setField(name: keyof BuyerFields, value: string) {
    setFields((f) => ({ ...f, [name]: value }));
    // Pesan kesalahan hilang begitu isiannya diperbaiki.
    if (errors[name]) setErrors((e) => ({ ...e, [name]: undefined }));
  }

  /** Saat pindah dari isian: hanya menegur isian yang sudah ditulis tetapi salah, bukan yang masih kosong. */
  function checkField(name: keyof BuyerFields) {
    if (fields[name].trim()) setErrors((e) => ({ ...e, [name]: validateBuyer(fields, serviceType)[name] }));
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    const found = validateBuyer(fields, serviceType);
    setErrors(found);
    const first = FIELD_ORDER.find((name) => found[name]);
    if (first) {
      e.preventDefault();
      formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
    }
  }

  function input(name: keyof BuyerFields, hintId?: string) {
    return {
      name,
      value: fields[name],
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setField(name, e.target.value),
      onBlur: () => checkField(name),
      "aria-invalid": errors[name] ? true : undefined,
      "aria-describedby": errors[name] ? `${name}-salah` : hintId,
      className: "isian",
    } as const;
  }

  return (
    <form
      ref={formRef}
      action={formAction}
      onSubmit={onSubmit}
      noValidate
      className="mx-auto w-full max-w-xl px-5 pb-[max(10px,env(safe-area-inset-bottom))] lg:grid lg:max-w-6xl lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-14 lg:px-10 lg:pb-16"
    >
      <input type="hidden" name="productId" value={product.id} />
      <input type="hidden" name="quantity" value={qty} />
      {viaWhatsapp && <input type="hidden" name="viaWhatsapp" value="1" />}

      <section className="lg:sticky lg:top-6 lg:self-start">
        <h1 id="judul-jumlah" className="pt-3 text-[min(2.6rem,calc((100vw-40px)/9))] lg:pt-6 lg:text-[min(3.6rem,4.6vw)]">
          Mau berapa botol?
        </h1>
        <p className="mt-3 text-kulit-muda lg:text-lg">
          {product.name}
          <span className="block">
            <strong className="font-semibold text-kulit tabular-nums">{formatRupiah(product.price)}</strong> per botol
          </span>
        </p>
        {product.description && <p className="mt-1 max-w-prose text-base text-kulit-muda">{product.description}</p>}

        <div className="mt-4">
          <BottleShelf quantity={qty} />
        </div>

        <div role="group" aria-labelledby="judul-jumlah" className="mt-5">
          <div className="flex items-center justify-center gap-5">
            <button type="button" aria-label="Kurangi satu botol" disabled={qty <= 1} onClick={() => setQty((q) => Math.max(1, q - 1))} className="tombol kaca h-16 w-16 !p-0">
              <MinusIcon />
            </button>
            <input
              aria-label="Jumlah botol"
              inputMode="numeric"
              autoComplete="off"
              value={qty}
              onFocus={(e) => e.target.select()}
              onChange={(e) => {
                const n = Number(e.target.value.replace(/\D/g, "")) || 1;
                setQty(Math.min(Math.max(1, n), maxQty));
              }}
              className="h-16 w-24 rounded-2xl bg-transparent text-center font-tajam text-6xl font-bold tabular-nums tracking-tight"
            />
            <button type="button" aria-label="Tambah satu botol" disabled={qty >= maxQty} onClick={() => setQty((q) => Math.min(maxQty, q + 1))} className="tombol tombol-jeruk h-16 w-16 !p-0">
              <PlusIcon />
            </button>
          </div>
          {product.stock <= 10 && (
            <p className="mt-2 text-center text-base font-semibold text-jeruk-tua">
              {qty >= maxQty ? `Itu semua stok yang ada, ${product.stock} botol.` : `Tinggal ${product.stock} botol.`}
            </p>
          )}
          {maxQty >= 3 && (
            <div className="mt-4 flex justify-center gap-2">
              {QUICK.filter((n) => n <= maxQty).map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-label={`${n} botol`}
                  aria-pressed={qty === n}
                  onClick={() => setQty(n)}
                  className="h-11 min-w-13 rounded-full px-3 font-semibold tabular-nums ring-1 ring-kulit/20 transition-colors duration-200 aria-pressed:bg-lemon aria-pressed:ring-jeruk-tua/40"
                >
                  {n}
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Di HP kedua pembungkus ini dilebur (contents) supaya bilah bayar menempel terhadap seluruh form. */}
      <div className="max-lg:contents lg:relative lg:mt-8">
        {/* Benda nyata di belakang kaca panel (layar lebar). */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/ui/jeruk.webp" alt="" width={387} height={420} className="absolute -bottom-14 -right-20 hidden w-60 max-w-none lg:block" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/ui/lemon.webp" alt="" width={385} height={420} className="absolute -right-10 -top-16 hidden w-44 max-w-none lg:block" />

        <div className="panel-pesan space-y-9 max-lg:contents lg:relative lg:space-y-8">
          <fieldset className="max-lg:mt-11">
            <legend className="text-xl font-semibold tracking-tight">Ambil atau diantar?</legend>
            <div className="pilihan mt-3">
              {(["PICKUP", "DELIVERY"] as const).map((t) => (
                <label key={t}>
                  <input type="radio" name="serviceType" value={t} checked={serviceType === t} onChange={() => setServiceType(t)} className="sr-only" />
                  <span className="block font-semibold">{SERVICE_LABEL[t]}</span>
                  <span className="block text-base leading-snug text-kulit-muda">{t === "PICKUP" ? "Tanpa ongkir" : "Ditambah ongkir"}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className="space-y-5">
            <legend className="mb-4 text-xl font-semibold tracking-tight">Atas nama siapa?</legend>
            <label className="block">
              <span className="font-semibold">Nama pemesan</span>
              <input {...input("customerName")} required maxLength={40} autoComplete="name" />
              <FieldError id="customerName-salah" message={errors.customerName} />
            </label>

            <label className="block">
              <span className="font-semibold">Nomor WhatsApp</span>
              {!delivery && <span className="text-kulit-muda"> (boleh dikosongkan)</span>}
              <input {...input("customerPhone", "telepon-info")} required={delivery} type="tel" inputMode="tel" autoComplete="tel" maxLength={20} placeholder="0812 3456 7890" />
              <FieldError id="customerPhone-salah" message={errors.customerPhone} />
              <span id="telepon-info" className="mt-1.5 block text-base text-kulit-muda">
                {delivery ? "Dipakai kurir untuk menghubungi kamu." : "Kami kabari saat pesanan siap diambil."}
              </span>
            </label>

            {delivery && (
              <label className="muncul block">
                <span className="font-semibold">Alamat antar</span>
                <textarea
                  {...input("deliveryAddress", "alamat-info")}
                  required
                  maxLength={300}
                  rows={3}
                  autoComplete="street-address"
                  placeholder="Nama jalan, nomor rumah atau vila, patokan, tautan Google Maps"
                />
                <FieldError id="deliveryAddress-salah" message={errors.deliveryAddress} />
                <span id="alamat-info" className="mt-1.5 block text-base text-kulit-muda">
                  {viaWhatsapp ? "Ongkos kirim dikonfirmasi lewat WhatsApp setelah pesanan dibuat." : "Ongkos kirim akan dikonfirmasi oleh toko."}
                </span>
              </label>
            )}

            {noteOpen || note ? (
              <label className="muncul block">
                <span className="font-semibold">Catatan</span>
                <span className="text-kulit-muda"> (boleh dikosongkan)</span>
                <textarea
                  name="note"
                  autoFocus
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  maxLength={200}
                  rows={2}
                  placeholder={delivery ? "Contoh: antar sore setelah jam 4" : "Contoh: ambil jam 10 pagi"}
                  className="isian"
                />
              </label>
            ) : (
              <button type="button" onClick={() => setNoteOpen(true)} className="min-h-11 font-semibold text-jeruk-tua underline decoration-1 underline-offset-4">
                Tambah catatan, misalnya jam {delivery ? "antar" : "ambil"}
              </button>
            )}
          </fieldset>

          <fieldset>
            <legend className="text-xl font-semibold tracking-tight">Bayar pakai apa?</legend>
            <div className="pilihan mt-3">
              {(["QRIS", "CASH"] as const).map((p) => (
                <label key={p}>
                  <input type="radio" name="paymentMethod" value={p} checked={payment === p} onChange={() => setPayment(p)} className="sr-only" />
                  <span className="block font-semibold">{p === "CASH" ? "Cash" : "QRIS"}</span>
                  <span className="block text-base leading-snug text-kulit-muda">
                    {p === "QRIS" ? "Scan kode toko" : delivery ? "Tunai ke kurir" : "Tunai di toko"}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="bilah kaca">
            {state.error && (
              <p role="alert" className="mb-2.5 mr-2.5 pt-1 font-semibold leading-snug text-sambal">
                {state.error}
              </p>
            )}
            {/* Harga mengambil semua sisa ruang. Di layar sempit tombol turun dan mengisi satu baris. */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5">
              <p aria-live="polite" aria-atomic="true" className="shrink-0 grow-[999] whitespace-nowrap leading-tight">
                <span className="block text-base text-kulit-muda">{qty} botol</span>
                <span className="block text-xl font-semibold leading-tight min-[390px]:text-[1.4rem] tabular-nums tracking-tight">{formatRupiah(total)}</span>
                {delivery && <span className="block text-sm text-kulit-muda">belum ongkir</span>}
              </p>
              <button type="submit" disabled={pending} aria-busy={pending} className="tombol tombol-jeruk min-h-15 grow !px-4 text-base min-[390px]:!px-5 min-[390px]:text-[1.0625rem]">
                {pending ? "Mengirim…" : viaWhatsapp ? "Lanjut ke WhatsApp" : "Pesan sekarang"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <span id={id} role="alert" className="mt-1.5 block text-base font-semibold text-sambal">
      {message}
    </span>
  );
}
