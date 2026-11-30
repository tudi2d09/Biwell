"use client";

import Link from "next/link";
import { useActionState, useEffect, useMemo, useState } from "react";
import type { PublicMenu } from "@/server/menus";
import { formatRupiah } from "@/lib/money";
import { matchesSearch } from "@/lib/search";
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
type ServiceType = "DINE_IN" | "TAKEAWAY";

type Props = {
  menus: PublicMenu[];
  mode: "pembeli" | "kasir";
  initialServiceType: ServiceType | null;
  /** Pesan lewat WhatsApp: nomor WA wajib, dibungkus, dikirim ke warung lewat WhatsApp setelah dibuat. */
  viaWhatsapp?: boolean;
  action: (prev: OrderFormState, formData: FormData) => Promise<OrderFormState>;
};

const SERVICE_LABEL: Record<ServiceType, string> = { DINE_IN: "Makan di tempat", TAKEAWAY: "Dibungkus" };

function loadCart(key: string): Record<number, number> {
  try {
    return JSON.parse(sessionStorage.getItem(key) ?? "{}");
  } catch {
    return {};
  }
}

function saveCart(key: string, cart: Record<number, number>) {
  try {
    sessionStorage.setItem(key, JSON.stringify(cart));
  } catch {
    /* penyimpanan tidak tersedia: keranjang tetap jalan di memori */
  }
}

export function clearCart(mode: "pembeli" | "kasir") {
  try {
    sessionStorage.removeItem(`keranjang:${mode}`);
  } catch {
    /* abaikan */
  }
}

export function OrderForm({ menus, mode, initialServiceType, viaWhatsapp = false, action }: Props) {
  const storageKey = `keranjang:${mode}`;
  const [cart, setCart] = useState<Record<number, number>>({});
  const [step, setStep] = useState<"pilih" | "bayar">("pilih");
  // Pesan lewat WhatsApp: pembeli wajib memilih sendiri makan di tempat atau dibungkus (tanpa pilihan bawaan).
  const [serviceType, setServiceType] = useState<ServiceType | null>(viaWhatsapp ? null : (initialServiceType ?? "DINE_IN"));
  const [payment, setPayment] = useState<"CASH" | "QRIS">("CASH");
  const [markPaid, setMarkPaid] = useState(true);
  const [cash, setCash] = useState("");
  const [query, setQuery] = useState("");
  const [printOnArrival] = usePrintOnArrival();
  // Field dikontrol agar tidak terhapus saat server menolak pesanan (React mereset form setelah aksi).
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [note, setNote] = useState("");
  const [state, formAction, pending] = useActionState(action, {});

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- keranjang dibaca dari sessionStorage setelah hidrasi
    setCart(loadCart(storageKey));
  }, [storageKey]);

  // Kasir: setelah pesanan tersimpan, kosongkan form untuk pesanan berikutnya.
  useEffect(() => {
    if (state.resetKey) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reset setelah aksi server berhasil
      setCart({});
      setStep("pilih");
      setCash("");
      setCustomerName("");
      setCustomerPhone("");
      setNote("");
      clearCart(mode);
      if (state.printUrl && (state.printOnLunas || printOnArrival)) window.location.href = state.printUrl;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- hanya dijalankan sekali per pesanan tersimpan (resetKey)
  }, [state.resetKey]);

  function setQty(id: number, qty: number) {
    setCart((prev) => {
      const next = { ...prev };
      if (qty <= 0) delete next[id];
      else next[id] = Math.min(qty, 99);
      saveCart(storageKey, next);
      return next;
    });
  }

  const byId = useMemo(() => new Map(menus.map((m) => [m.id, m])), [menus]);
  const lines = Object.entries(cart)
    .map(([id, qty]) => ({ menu: byId.get(Number(id)), qty }))
    .filter((l): l is { menu: PublicMenu; qty: number } => !!l.menu && l.menu.available);
  const total = lines.reduce((s, l) => s + l.menu.price * l.qty, 0);
  const count = lines.reduce((s, l) => s + l.qty, 0);
  const cashNumber = Number(cash.replace(/\D/g, "")) || 0;

  const groups = useMemo(() => {
    const map = new Map<string, PublicMenu[]>();
    for (const m of menus.filter((m) => matchesSearch([m.name, m.description], query))) {
      const key = m.category ?? "Menu";
      map.set(key, [...(map.get(key) ?? []), m]);
    }
    return [...map];
  }, [menus, query]);

  if (menus.length === 0) {
    return <p className="px-4 py-10 text-abu">Belum ada menu yang bisa dipesan. Tanyakan ke kasir, ya.</p>;
  }

  if (step === "bayar" && lines.length > 0) {
    return (
      <form action={formAction} className="px-4 pt-4 pb-32">
        <input type="hidden" name="items" value={JSON.stringify(lines.map((l) => ({ menuId: l.menu.id, quantity: l.qty })))} />
        <input type="hidden" name="serviceType" value={serviceType ?? ""} />
        {viaWhatsapp && <input type="hidden" name="viaWhatsapp" value="1" />}
        <button type="button" onClick={() => setStep("pilih")} className="text-daun font-semibold py-2">
          ‹ Ubah pesanan
        </button>

        <h2 className="mt-2 text-2xl font-extrabold">Pesananmu</h2>
        {viaWhatsapp && <p className="text-abu">Pesan lewat WhatsApp. Mau makan di tempat atau dibungkus?</p>}
        {mode === "kasir" || viaWhatsapp ? (
          <div className="mt-3 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Tipe pesanan">
            {(["DINE_IN", "TAKEAWAY"] as const).map((t) => (
              <button
                key={t}
                type="button"
                role="radio"
                aria-checked={serviceType === t}
                onClick={() => setServiceType(t)}
                className={`rounded-xl border-2 py-3 font-semibold ${serviceType === t ? "border-daun bg-daun-muda text-daun-tua" : "border-garis bg-white"}`}
              >
                {SERVICE_LABEL[t]}
              </button>
            ))}
          </div>
        ) : (
          <p className="text-abu">{serviceType ? SERVICE_LABEL[serviceType] : ""}</p>
        )}

        <ul className="mt-4 divide-y divide-garis rounded-2xl bg-white border border-garis">
          {lines.map((l) => (
            <li key={l.menu.id} className="flex justify-between gap-3 px-4 py-3">
              <span>
                <span className="font-semibold">{l.menu.name}</span>
                <span className="block text-sm text-abu">
                  {l.qty} × {formatRupiah(l.menu.price)}
                </span>
              </span>
              <span className="font-semibold tabular-nums">{formatRupiah(l.qty * l.menu.price)}</span>
            </li>
          ))}
          <li className="flex justify-between px-4 py-3 text-lg font-extrabold">
            <span>Total</span>
            <span className="tabular-nums">{formatRupiah(total)}</span>
          </li>
        </ul>

        <label className="mt-6 block">
          <span className="font-semibold">Nama pemesan</span>
          <input
            name="customerName"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            required
            maxLength={40}
            autoComplete="given-name"
            placeholder="Nama untuk dipanggil saat pesanan siap"
            className="mt-1 w-full rounded-xl border-2 border-garis bg-white px-4 py-3 text-lg focus:border-daun outline-none"
          />
        </label>

        <label className="mt-4 block">
          <span className="font-semibold">Nomor WhatsApp</span>
          {!viaWhatsapp && <span className="text-abu"> (boleh dikosongkan)</span>}
          <input
            name="customerPhone"
            required={viaWhatsapp}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={customerPhone}
            onChange={(e) => setCustomerPhone(e.target.value)}
            maxLength={20}
            placeholder="0812 3456 7890"
            className="mt-1 w-full rounded-xl border-2 border-garis bg-white px-4 py-3 text-lg focus:border-daun outline-none"
          />
          <span className="mt-1 block text-sm text-abu">
            {viaWhatsapp
              ? "Wajib diisi. Pesanan dikonfirmasi lewat WhatsApp dan kami kabari saat sudah siap."
              : mode === "pembeli"
                ? "Kami kabari lewat WhatsApp saat pesanan sudah siap."
                : "Untuk mengabari pembeli saat pesanan siap."}
          </span>
        </label>

        <label className="mt-4 block">
          <span className="font-semibold">Catatan khusus</span>
          <span className="text-abu"> (boleh dikosongkan)</span>
          <textarea
            name="note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={200}
            rows={2}
            placeholder="Contoh: tidak pedas, sambal dipisah"
            className="mt-1 w-full rounded-xl border-2 border-garis bg-white px-4 py-3 focus:border-daun outline-none"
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
                <span className="block text-sm text-abu">{p === "CASH" ? "Bayar tunai di kasir" : "Scan QRIS warung"}</span>
              </label>
            ))}
          </div>
        </fieldset>

        {mode === "kasir" && (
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

        <div className="fixed inset-x-0 bottom-0 bg-white border-t border-garis">
          <div className="mx-auto max-w-xl px-4 py-3">
            <button
              type="submit"
              disabled={pending || !serviceType}
              className="w-full rounded-2xl bg-daun py-4 text-lg font-bold text-white disabled:opacity-60 active:bg-daun-tua"
            >
              {pending
                ? "Mengirim pesanan…"
                : !serviceType
                  ? "Pilih makan di tempat atau dibungkus"
                  : viaWhatsapp
                    ? `Buat pesanan ${formatRupiah(total)}`
                    : `Kirim pesanan ${formatRupiah(total)}`}
            </button>
          </div>
        </div>
      </form>
    );
  }

  return (
    <div className="pb-32">
      {state.success && (
        <p role="status" className="mx-4 mt-4 rounded-xl bg-daun-muda px-4 py-3 font-semibold text-daun-tua">
          {state.success}
        </p>
      )}
      {mode === "pembeli" && (
        <p className="px-4 pt-4 text-abu">
          {viaWhatsapp ? "Pesan lewat WhatsApp" : serviceType ? SERVICE_LABEL[serviceType] : ""}.{" "}
          <Link href="/" className="text-daun font-semibold underline-offset-2 hover:underline">
            Ganti
          </Link>
        </p>
      )}
      <div className="sticky top-0 z-10 bg-nasi px-4 pt-3 pb-2">
        <label className="relative block">
          <span className="sr-only">Cari menu</span>
          <svg viewBox="0 0 24 24" aria-hidden className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-abu" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.5-3.5" />
          </svg>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari menu, misalnya ayam bakar"
            enterKeyHint="search"
            className="w-full rounded-xl border-2 border-garis bg-white py-3 pl-10 pr-4 text-base focus:border-daun outline-none"
          />
        </label>
      </div>
      {groups.length === 0 && (
        <p className="px-4 py-10 text-center text-abu">
          Tidak ada menu yang cocok dengan &quot;{query.trim()}&quot;.{" "}
          <button type="button" onClick={() => setQuery("")} className="font-semibold text-daun underline">
            Tampilkan semua menu
          </button>
        </p>
      )}
      {groups.map(([category, items]) => (
        <section key={category} className="mt-4">
          <h2 className="px-4 text-lg font-extrabold">{category}</h2>
          <ul className="mt-2 divide-y divide-garis bg-white border-y border-garis">
            {items.map((m) => {
              const qty = cart[m.id] ?? 0;
              return (
                <li key={m.id} className={`flex items-center gap-3 px-4 py-3 ${m.available ? "" : "opacity-55"}`}>
                  {m.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={m.imageUrl} alt="" className="h-18 w-18 shrink-0 rounded-xl object-cover bg-daun-muda" />
                  ) : (
                    <span aria-hidden className="h-18 w-18 shrink-0 rounded-xl bg-daun-muda text-daun text-2xl font-extrabold grid place-items-center">
                      {m.name.charAt(0)}
                    </span>
                  )}
                  <span className="flex-1 min-w-0">
                    <span className="block font-semibold leading-snug">{m.name}</span>
                    {m.description && <span className="text-sm leading-snug text-abu line-clamp-2">{m.description}</span>}
                    <span className="block tabular-nums text-abu">{formatRupiah(m.price)}</span>
                    {!m.available && <span className="mt-1 inline-block rounded bg-sambal-muda px-2 text-sm font-semibold text-sambal">Habis</span>}
                  </span>
                  {m.available &&
                    (qty === 0 ? (
                      <button
                        type="button"
                        onClick={() => setQty(m.id, 1)}
                        className="rounded-xl border-2 border-daun px-4 py-2 font-bold text-daun active:bg-daun-muda"
                      >
                        Tambah
                      </button>
                    ) : (
                      <span className="flex items-center gap-1">
                        <button type="button" aria-label={`Kurangi ${m.name}`} onClick={() => setQty(m.id, qty - 1)} className="h-10 w-10 rounded-xl bg-daun-muda text-xl font-bold text-daun">
                          −
                        </button>
                        <span className="w-8 text-center text-lg font-bold tabular-nums" aria-live="polite">
                          {qty}
                        </span>
                        <button type="button" aria-label={`Tambah ${m.name}`} onClick={() => setQty(m.id, qty + 1)} className="h-10 w-10 rounded-xl bg-daun text-xl font-bold text-white">
                          +
                        </button>
                      </span>
                    ))}
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      {count > 0 && (
        <div className="fixed inset-x-0 bottom-0 bg-white border-t border-garis">
          <div className="mx-auto max-w-xl flex items-center gap-4 px-4 py-3">
            <span className="flex-1">
              <span className="block text-sm text-abu">{count} item</span>
              <span className="block text-xl font-extrabold tabular-nums">{formatRupiah(total)}</span>
            </span>
            <button type="button" onClick={() => setStep("bayar")} className="rounded-2xl bg-daun px-6 py-4 text-lg font-bold text-white active:bg-daun-tua">
              Lanjut bayar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
