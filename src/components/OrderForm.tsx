"use client";

import { useActionState, useEffect, useState } from "react";
import type { PublicProduct } from "@/server/product";
import { cartItems, pickSize, quantityOf, setQuantity, startCart } from "@/lib/cart";
import { formatRupiah } from "@/lib/money";
import { qtyField } from "@/lib/order-fields";
import { SERVICE_LABEL, type ServiceType } from "@/lib/service";
import { expandBottles, sizeLabel, sizeSummary } from "@/lib/sizes";
import { QuantityStepper, SizePicker } from "./BottlePicker";
import { BottleRow } from "./warung/BottleRow";
import { CashInput } from "./warung/CashInput";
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
  /** Ukuran yang sudah ada harganya, paling sedikit satu. */
  products: PublicProduct[];
  action: (prev: OrderFormState, formData: FormData) => Promise<OrderFormState>;
};

const MAX = 99;

/** Form pesanan baru untuk kasir. Halaman pembeli memakai components/pembeli/BuyerOrderForm.tsx. */
export function OrderForm({ products, action }: Props) {
  const [cart, setCart] = useState(() => startCart(products[0].id));
  const [serviceType, setServiceType] = useState<ServiceType>("PICKUP");
  const [payment, setPayment] = useState<"CASH" | "QRIS">("CASH");
  const [markPaid, setMarkPaid] = useState(true);
  const [cash, setCash] = useState("");
  const [printOnArrival] = usePrintOnArrival();
  // Field dikontrol agar tidak terhapus saat server menolak pesanan (React mereset form setelah aksi).
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [address, setAddress] = useState("");
  const [note, setNote] = useState("");
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [state, formAction, pending] = useActionState(action, {});

  // Kasir: setelah pesanan tersimpan, kosongkan form untuk pesanan berikutnya.
  useEffect(() => {
    if (state.resetKey) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reset setelah aksi server berhasil
      setCart(startCart(products[0].id));
      setServiceType("PICKUP");
      setCash("");
      setCustomerName("");
      setCustomerPhone("");
      setAddress("");
      setNote("");
      setDetailsOpen(false);
      // Tombol Simpan ada di bawah, kabar berhasil ada di atas: bawa kasir ke kabar itu dan ke awal form.
      window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      if (state.printUrl && (state.printOnLunas || printOnArrival)) window.location.href = state.printUrl;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- hanya dijalankan sekali per pesanan tersimpan (resetKey)
  }, [state.resetKey]);

  const active = products.find((p) => p.id === cart.activeId) ?? products[0];
  const qty = quantityOf(cart, active.id);
  const items = cartItems(cart, products).map(({ product, quantity }) => ({ id: product.id, sizeMl: product.sizeMl, price: product.price, quantity }));
  const total = items.reduce((n, i) => n + i.quantity * i.price, 0);
  const delivery = serviceType === "DELIVERY";
  // Data pembeli hanya wajib untuk pesanan antar. Pembeli yang datang langsung cukup jumlah dan cara bayar.
  const showDetails = delivery || detailsOpen;

  return (
    <form action={formAction} className="grid gap-x-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:items-start">
      {items.map((i) => (
        <input key={i.id} type="hidden" name={qtyField(i.id)} value={i.quantity} />
      ))}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-7">
        {state.success && (
          <p role="status" className="kabar kabar-ok -mb-2">
            {state.success}
          </p>
        )}

        <section aria-labelledby="judul-jumlah">
          <h2 id="judul-jumlah" className="sr-only">
            Jumlah botol
          </h2>
          {products.length > 1 && (
            <div className="mb-4 flex justify-center">
              <SizePicker products={products} cart={cart} onPick={(id) => setCart((c) => pickSize(c, id))} />
            </div>
          )}
          <BottleRow bottles={expandBottles(items)} filled hideCount />
          <div className="mt-4">
            <QuantityStepper cart={cart} max={MAX} onChange={(n) => setCart((c) => setQuantity(c, n, MAX))} label={sizeLabel(active.sizeMl)} minusClass="tombol-garis" />
          </div>
          <p className="mt-3 text-center text-[0.9375rem] text-kulit-muda">
            {active.name}, {formatRupiah(active.price)} per botol.{" "}
            <span className={active.stock < qty ? "font-semibold text-sambal" : ""}>Stok tercatat {active.stock} botol.</span>
          </p>
        </section>

        <fieldset>
          <legend className="text-xl font-semibold tracking-tight">Cara terima</legend>
          <div className="pilihan mt-3">
            {(["PICKUP", "DELIVERY"] as const).map((t) => (
              <label key={t}>
                <input type="radio" name="serviceType" value={t} checked={serviceType === t} onChange={() => setServiceType(t)} className="sr-only" />
                <span className="block font-semibold">{SERVICE_LABEL[t]}</span>
                <span className="block text-[0.9375rem] leading-snug text-kulit-muda">{t === "PICKUP" ? "Beli langsung" : "Ke alamat pembeli"}</span>
              </label>
            ))}
          </div>
        </fieldset>

        {!showDetails && (
          <button type="button" onClick={() => setDetailsOpen(true)} className="tautan -my-2 justify-self-start text-left">
            Tambah nama, WhatsApp, atau catatan
          </button>
        )}
        <fieldset hidden={!showDetails} className={showDetails ? "grid gap-4" : undefined}>
          <legend className="mb-3 text-xl font-semibold tracking-tight">Pembeli</legend>
          <label className="block">
            <span className="font-semibold">Nama pemesan</span>
            <span className="text-kulit-muda"> (boleh dikosongkan)</span>
            <input name="customerName" value={customerName} onChange={(e) => setCustomerName(e.target.value)} maxLength={40} autoComplete="off" placeholder="Pembeli" className="isian" />
          </label>

          <label className="block">
            <span className="font-semibold">Nomor WhatsApp</span>
            {!delivery && <span className="text-kulit-muda"> (boleh dikosongkan)</span>}
            <input
              name="customerPhone"
              required={delivery}
              type="tel"
              inputMode="tel"
              autoComplete="off"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              maxLength={20}
              placeholder="0812 3456 7890"
              className="isian"
            />
            <span className="mt-1.5 block text-[0.9375rem] text-kulit-muda">
              {delivery ? "Wajib, agar kurir bisa menghubungi." : "Untuk mengabari pembeli saat pesanan siap."}
            </span>
          </label>

          {delivery && (
            <label className="muncul block">
              <span className="font-semibold">Alamat antar</span>
              <textarea
                name="deliveryAddress"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                required
                maxLength={300}
                rows={3}
                autoComplete="off"
                placeholder="Nama jalan, nomor rumah atau vila, patokan, tautan Google Maps"
                className="isian"
              />
            </label>
          )}

          <label className="block">
            <span className="font-semibold">Catatan</span>
            <span className="text-kulit-muda"> (boleh dikosongkan)</span>
            <textarea
              name="note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={200}
              rows={2}
              placeholder={delivery ? "Contoh: antar sore setelah jam 4" : "Contoh: ambil jam 10 pagi"}
              className="isian"
            />
          </label>
        </fieldset>
      </div>

      {/* Di HP pembungkus ini dilebur (contents) supaya bilah simpan menempel terhadap seluruh form. */}
      <div className="panel max-lg:contents lg:sticky lg:top-9 lg:p-7">
        <fieldset className="max-lg:mt-7">
          <legend className="text-xl font-semibold tracking-tight">Bayar dengan</legend>
          <div className="pilihan mt-3">
            {(["CASH", "QRIS"] as const).map((p) => (
              <label key={p}>
                <input type="radio" name="paymentMethod" value={p} checked={payment === p} onChange={() => setPayment(p)} className="sr-only" />
                <span className="block font-semibold">{p === "CASH" ? "Cash" : "QRIS"}</span>
                <span className="block text-[0.9375rem] leading-snug text-kulit-muda">{p === "QRIS" ? "Scan kode toko" : "Bayar tunai"}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="mt-4">
          <label className="baris-saklar">
            Langsung tandai lunas
            <input type="checkbox" role="switch" name="markPaid" checked={markPaid} onChange={(e) => setMarkPaid(e.target.checked)} className="saklar" />
          </label>
          {markPaid && payment === "CASH" && (
            <div className="mt-3">
              <CashInput name="cashReceived" total={total} value={cash} onChange={setCash} />
            </div>
          )}
        </div>

        {state.error && (
          <p role="alert" className="kabar kabar-salah mt-5 max-lg:sticky max-lg:bottom-[calc(var(--nav)+var(--aman)+92px)] max-lg:z-10">
            {state.error}
          </p>
        )}

        <div className="bilah-toko kaca">
          <p aria-live="polite" aria-atomic="true" className="shrink-0 leading-tight lg:basis-full">
            <span className="block text-[0.9375rem] text-kulit-muda">{products.length > 1 ? sizeSummary(items) : `${qty} botol`}</span>
            <span className="block text-xl font-semibold tabular-nums tracking-tight lg:font-tajam lg:text-5xl lg:font-bold">{formatRupiah(total)}</span>
          </p>
          <button type="submit" disabled={pending} aria-busy={pending} className="tombol tombol-jeruk text-lg">
            {pending ? "Menyimpan…" : "Simpan pesanan"}
          </button>
        </div>
      </div>
    </form>
  );
}
