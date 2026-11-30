"use client";

import { useActionState, useEffect, useState } from "react";
import type { PublicProduct } from "@/server/product";
import { formatRupiah } from "@/lib/money";
import { SERVICE_LABEL, type ServiceType } from "@/lib/service";
import { usePrintOnArrival } from "./warung/print-prefs";

export type OrderFormState = {
  error?: string;
  success?: string;
  resetKey?: number;
  /** URL struk RawBT untuk pesanan yang baru disimpan (kasir). */
  printUrl?: string;
  /** true bila struk harus dicetak karena pesanan langsung lunas dan cetak otomatis Lunas aktif. */
  printOnLunas?: boolean;
};

type Props = {
  product: PublicProduct;
  mode: "pembeli" | "kasir";
  /** Toko punya nomor WhatsApp: pesanan antar dikonfirmasi lewat WhatsApp (ongkir dibicarakan di chat). */
  shopHasWhatsapp?: boolean;
  action: (prev: OrderFormState, formData: FormData) => Promise<OrderFormState>;
};

const QUICK = [1, 3, 5, 7, 10];
const MAX = 99;

const SERVICE_HINT: Record<"pembeli" | "kasir", Record<ServiceType, string>> = {
  pembeli: { PICKUP: "Ambil sendiri di toko Biwell Shot", DELIVERY: "Diantar ke alamatmu" },
  kasir: { PICKUP: "Beli langsung / diambil di toko", DELIVERY: "Diantar ke alamat pembeli" },
};

export function clearCart(_mode: "pembeli" | "kasir") {
  // Tidak ada keranjang lagi (satu produk); dipertahankan agar halaman status tetap bisa memanggilnya.
  void _mode;
}

const field = "mt-1 w-full rounded-xl border-2 border-garis bg-white px-4 py-3 text-lg focus:border-daun outline-none";

export function OrderForm({ product, mode, shopHasWhatsapp = false, action }: Props) {
  const kasir = mode === "kasir";
  const maxQty = kasir ? MAX : Math.min(MAX, Math.max(product.stock, 0));
  const [qty, setQty] = useState(1);
  const [serviceType, setServiceType] = useState<ServiceType>("PICKUP");
  const [payment, setPayment] = useState<"CASH" | "QRIS">(kasir ? "CASH" : "QRIS");
  const [markPaid, setMarkPaid] = useState(true);
  const [cash, setCash] = useState("");
  const [printOnArrival] = usePrintOnArrival();
  // Field dikontrol agar tidak terhapus saat server menolak pesanan (React mereset form setelah aksi).
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [address, setAddress] = useState("");
  const [note, setNote] = useState("");
  const [state, formAction, pending] = useActionState(action, {});

  // Kasir: setelah pesanan tersimpan, kosongkan form untuk pesanan berikutnya.
  useEffect(() => {
    if (state.resetKey) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reset setelah aksi server berhasil
      setQty(1);
      setServiceType("PICKUP");
      setCash("");
      setCustomerName("");
      setCustomerPhone("");
      setAddress("");
      setNote("");
      if (state.printUrl && (state.printOnLunas || printOnArrival)) window.location.href = state.printUrl;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- hanya dijalankan sekali per pesanan tersimpan (resetKey)
  }, [state.resetKey]);

  const total = product.price * qty;
  const cashNumber = Number(cash.replace(/\D/g, "")) || 0;
  const delivery = serviceType === "DELIVERY";
  const viaWhatsapp = !kasir && delivery && shopHasWhatsapp;

  if (product.price <= 0) {
    return (
      <p className="px-4 py-10 text-abu">
        {kasir ? "Harga jual belum diatur. Atur dulu di halaman Harga Produk." : "Produk belum bisa dipesan saat ini. Coba lagi nanti, ya."}
      </p>
    );
  }

  const soldOut = !kasir && !product.available;

  return (
    <form action={formAction} className="px-4 pt-4 pb-32">
      <input type="hidden" name="productId" value={product.id} />
      <input type="hidden" name="quantity" value={qty} />
      <input type="hidden" name="serviceType" value={serviceType} />
      {viaWhatsapp && <input type="hidden" name="viaWhatsapp" value="1" />}

      {state.success && (
        <p role="status" className="mb-4 rounded-xl bg-daun-muda px-4 py-3 font-semibold text-daun-tua">
          {state.success}
        </p>
      )}

      <section className="flex gap-4 rounded-3xl bg-white border border-garis p-4">
        {product.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={product.imageUrl} alt="" className="h-28 w-24 shrink-0 rounded-2xl object-cover bg-daun-muda" />
        ) : (
          <span aria-hidden className="grid h-28 w-24 shrink-0 place-items-center rounded-2xl bg-daun-muda">
            <Bottle className="h-20 text-daun" />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-extrabold leading-tight">{product.name}</h2>
          {product.description && <p className="mt-1 text-sm leading-snug text-abu">{product.description}</p>}
          <p className="mt-2 text-lg font-bold tabular-nums">
            {formatRupiah(product.price)} <span className="text-sm font-semibold text-abu">/ botol</span>
          </p>
          {soldOut ? (
            <span className="mt-1 inline-block rounded bg-sambal-muda px-2 text-sm font-semibold text-sambal">Sedang habis</span>
          ) : (
            <p className={`text-sm ${product.stock <= 0 ? "font-semibold text-sambal" : "text-abu"}`}>
              {kasir ? `Stok tercatat ${product.stock} botol` : product.stock <= 10 ? `Tinggal ${product.stock} botol` : "Tersedia"}
            </p>
          )}
        </div>
      </section>

      {soldOut ? (
        <p className="mt-6 text-center text-abu">Maaf kak, stok hari ini sudah habis. Coba lagi nanti, ya.</p>
      ) : (
        <>
          <fieldset className="mt-6">
            <legend className="font-semibold">Jumlah botol</legend>
            <div className="mt-2 flex items-center gap-3">
              <button
                type="button"
                aria-label="Kurangi"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="h-14 w-14 rounded-2xl bg-daun-muda text-3xl font-bold text-daun"
              >
                −
              </button>
              <input
                aria-label="Jumlah botol"
                inputMode="numeric"
                value={qty}
                onChange={(e) => {
                  const n = Number(e.target.value.replace(/\D/g, "")) || 1;
                  setQty(Math.min(Math.max(1, n), maxQty || 1));
                }}
                className="h-14 w-20 rounded-2xl border-2 border-garis bg-white text-center text-2xl font-extrabold tabular-nums focus:border-daun outline-none"
              />
              <button
                type="button"
                aria-label="Tambah"
                onClick={() => setQty((q) => Math.min(maxQty || 1, q + 1))}
                className="h-14 w-14 rounded-2xl bg-daun text-3xl font-bold text-white"
              >
                +
              </button>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {QUICK.filter((n) => n <= (maxQty || 1)).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setQty(n)}
                  className={`rounded-full border-2 px-4 py-1.5 font-semibold ${qty === n ? "border-daun bg-daun-muda text-daun-tua" : "border-garis bg-white"}`}
                >
                  {n} botol
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset className="mt-6">
            <legend className="font-semibold">{kasir ? "Cara terima" : "Mau diambil atau diantar?"}</legend>
            <div className="mt-2 grid grid-cols-2 gap-2" role="radiogroup">
              {(["PICKUP", "DELIVERY"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  role="radio"
                  aria-checked={serviceType === t}
                  onClick={() => setServiceType(t)}
                  className={`rounded-xl border-2 px-3 py-3 text-left ${serviceType === t ? "border-daun bg-daun-muda" : "border-garis bg-white"}`}
                >
                  <span className="block font-bold">{SERVICE_LABEL[t]}</span>
                  <span className="block text-sm text-abu">{SERVICE_HINT[mode][t]}</span>
                </button>
              ))}
            </div>
          </fieldset>

          <label className="mt-6 block">
            <span className="font-semibold">Nama pemesan</span>
            {kasir && <span className="text-abu"> (boleh dikosongkan)</span>}
            <input
              name="customerName"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              required={!kasir}
              maxLength={40}
              autoComplete="name"
              placeholder={kasir ? "Pembeli" : "Nama kamu"}
              className={field}
            />
          </label>

          <label className="mt-4 block">
            <span className="font-semibold">Nomor WhatsApp</span>
            {!delivery && <span className="text-abu"> (boleh dikosongkan)</span>}
            <input
              name="customerPhone"
              required={delivery}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              maxLength={20}
              placeholder="0812 3456 7890"
              className={field}
            />
            <span className="mt-1 block text-sm text-abu">
              {delivery ? "Wajib, agar kurir bisa menghubungi." : kasir ? "Untuk mengabari pembeli saat pesanan siap." : "Kami kabari lewat WhatsApp saat pesanan siap diambil."}
            </span>
          </label>

          {delivery && (
            <label className="mt-4 block">
              <span className="font-semibold">Alamat antar</span>
              <textarea
                name="deliveryAddress"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                required
                maxLength={300}
                rows={3}
                autoComplete="street-address"
                placeholder="Nama jalan, nomor rumah/villa, patokan, link Google Maps"
                className={field}
              />
              {!kasir && (
                <span className="mt-1 block text-sm text-abu">
                  {viaWhatsapp ? "Ongkos kirim dikonfirmasi lewat WhatsApp setelah pesanan dibuat." : "Ongkos kirim akan dikonfirmasi oleh toko."}
                </span>
              )}
            </label>
          )}

          <label className="mt-4 block">
            <span className="font-semibold">Catatan</span>
            <span className="text-abu"> (boleh dikosongkan)</span>
            <textarea
              name="note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={200}
              rows={2}
              placeholder={delivery ? "Contoh: antar sore setelah jam 4" : "Contoh: ambil jam 10 pagi"}
              className={`${field} text-base`}
            />
          </label>

          <fieldset className="mt-6">
            <legend className="font-semibold">Bayar dengan</legend>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {(["CASH", "QRIS"] as const).map((p) => (
                <label
                  key={p}
                  className={`cursor-pointer rounded-xl border-2 px-4 py-3 ${payment === p ? "border-daun bg-daun-muda" : "border-garis bg-white"}`}
                >
                  <input type="radio" name="paymentMethod" value={p} checked={payment === p} onChange={() => setPayment(p)} className="sr-only" />
                  <span className="block font-bold">{p === "CASH" ? "Cash" : "QRIS"}</span>
                  <span className="block text-sm text-abu">
                    {p === "QRIS" ? "Scan QRIS Biwell Shot" : delivery && !kasir ? "Bayar tunai ke kurir" : "Bayar tunai di toko"}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          {kasir && (
            <div className="mt-6 rounded-2xl bg-white border border-garis p-4">
              <label className="flex items-center gap-3 font-semibold">
                <input type="checkbox" name="markPaid" checked={markPaid} onChange={(e) => setMarkPaid(e.target.checked)} className="h-5 w-5 accent-daun" />
                Langsung tandai lunas
              </label>
              {markPaid && payment === "CASH" && (
                <label className="mt-3 block">
                  <span className="text-sm text-abu">Uang diterima (boleh dikosongkan)</span>
                  <input
                    name="cashReceived"
                    inputMode="numeric"
                    value={cash}
                    onChange={(e) => setCash(e.target.value)}
                    className="mt-1 w-full rounded-xl border-2 border-garis px-4 py-2 text-lg tabular-nums"
                  />
                  {cashNumber > 0 && (
                    <span className={`mt-1 block font-semibold ${cashNumber < total ? "text-sambal" : "text-daun"}`}>
                      {cashNumber < total ? `Kurang ${formatRupiah(total - cashNumber)}` : `Kembalian ${formatRupiah(cashNumber - total)}`}
                    </span>
                  )}
                </label>
              )}
            </div>
          )}

          {state.error && (
            <p role="alert" className="mt-4 rounded-xl bg-sambal-muda px-4 py-3 text-sambal font-semibold">
              {state.error}
            </p>
          )}

          <div className="fixed inset-x-0 bottom-0 z-10 bg-white border-t border-garis">
            <div className="mx-auto flex max-w-xl items-center gap-4 px-4 py-3">
              <span className="shrink-0">
                <span className="block text-sm text-abu">{qty} botol</span>
                <span className="block text-xl font-extrabold tabular-nums">{formatRupiah(total)}</span>
              </span>
              <button
                type="submit"
                disabled={pending}
                className="flex-1 rounded-2xl bg-daun py-4 text-lg font-bold text-white disabled:opacity-60 active:bg-daun-tua"
              >
                {pending ? "Mengirim…" : kasir ? "Simpan pesanan" : viaWhatsapp ? "Lanjut ke WhatsApp" : "Pesan sekarang"}
              </button>
            </div>
          </div>
        </>
      )}
    </form>
  );
}

/** Ilustrasi botol shot kecil (dipakai bila belum ada foto produk). */
export function Bottle({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 80" aria-hidden className={className}>
      <rect x="13" y="2" width="14" height="10" rx="2" fill="currentColor" />
      <path d="M14 12h12v6c0 3 6 6 6 12v42a6 6 0 0 1-6 6H14a6 6 0 0 1-6-6V30c0-6 6-9 6-12z" fill="currentColor" opacity=".2" />
      <path d="M14 12h12v6c0 3 6 6 6 12v42a6 6 0 0 1-6 6H14a6 6 0 0 1-6-6V30c0-6 6-9 6-12z" fill="none" stroke="currentColor" strokeWidth="2.5" />
      <rect x="8" y="38" width="24" height="18" fill="currentColor" opacity=".55" />
    </svg>
  );
}
