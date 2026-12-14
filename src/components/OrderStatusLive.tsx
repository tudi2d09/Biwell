"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { PublicOrder } from "@/server/orders";
import { formatRupiah } from "@/lib/money";
import { serviceLabel } from "@/lib/service";
import { buyerToShopMessage, waLink } from "@/lib/whatsapp";
import { Bottle } from "./Bottle";
import { CheckIcon, DownloadIcon, WhatsappIcon } from "./icons";

/** Botol di halaman status terisi sesuai kemajuan pesanan. */
const STEPS = [
  { status: "MENUNGGU_BAYAR", level: 0.2, next: "Bayar", now: "Menunggu bayar", done: "Sudah dibayar" },
  { status: "LUNAS", level: 0.62, next: "Disiapkan", now: "Lunas, sedang disiapkan", done: "Sudah disiapkan" },
  { status: "SELESAI", level: 1, next: "Selesai", now: "Selesai, selamat menikmati", done: "Selesai" },
] as const;

const paymentLabel = (p: PublicOrder["paymentMethod"]) => (p === "CASH" ? "Cash" : "QRIS");

export function OrderStatusLive({ token, initial }: { token: string; initial: PublicOrder }) {
  const [order, setOrder] = useState(initial);
  const [confirmError, setConfirmError] = useState<string | null>(null);

  useEffect(() => {
    if (order.status === "SELESAI" || order.status === "BATAL") return;
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/api/pesanan/${token}`, { cache: "no-store" });
        if (res.ok) setOrder(await res.json());
      } catch {
        /* koneksi putus sebentar: coba lagi di putaran berikutnya */
      }
    }, 5000);
    return () => clearInterval(timer);
  }, [token, order.status]);

  const cancelled = order.status === "BATAL";
  const waiting = order.status === "MENUNGGU_BAYAR";
  // Pesan lewat WhatsApp yang belum dikirim: pesanan belum masuk ke toko.
  const needsWhatsapp = order.viaWhatsapp && !order.whatsappConfirmed && !cancelled;
  const current = STEPS.findIndex((s) => s.status === order.status);
  const level = cancelled ? 0 : needsWhatsapp ? 0.06 : STEPS[current].level;

  /** Buka WhatsApp toko dengan pesan berisi data pesanan (di dalam ketukan agar tidak diblokir). */
  function openShopChat() {
    const text = buyerToShopMessage(
      { ...order, items: order.items.map((i) => ({ name: i.name, quantity: i.quantity })) },
      order.shopName,
      window.location.href,
    );
    window.open(waLink(order.shopWhatsapp!, text), "_blank", "noopener");
  }

  async function sendViaWhatsapp() {
    setConfirmError(null);
    openShopChat();
    try {
      const res = await fetch(`/api/pesanan/${token}/konfirmasi-wa`, { method: "POST" });
      if (!res.ok) throw new Error();
      setOrder(await res.json());
    } catch {
      setConfirmError("Pesanan belum tercatat di toko. Periksa internet, lalu tekan tombol di atas sekali lagi.");
    }
  }

  return (
    <div className="mx-auto grid w-full max-w-xl gap-x-16 gap-y-9 px-5 pb-16 pt-3 lg:max-w-6xl lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:px-10 lg:pt-8">
      <section>
        <h1 className="text-[2.6rem] lg:text-6xl">Pesanan {order.number}</h1>
        <p className="mt-2.5 text-kulit-muda">
          Atas nama <strong className="font-semibold text-kulit">{order.customerName}</strong>, {serviceLabel(order.serviceType).toLowerCase()}.
        </p>
        {order.deliveryAddress && <p className="mt-1 text-base text-kulit-muda">{order.deliveryAddress}</p>}

        <div className="mt-7 flex items-center gap-7">
          <div className="relative">
            <span aria-hidden className="absolute -inset-x-10 inset-y-0 -z-10 rounded-full bg-[radial-gradient(closest-side,rgb(255_170_40/0.36),transparent)]" />
            <Bottle level={level} sizeMl={order.items[0]?.sizeMl} className="h-60 lg:h-96" />
          </div>
          <div aria-live="polite" className="min-w-0 flex-1">
            {cancelled ? (
              <p className="text-2xl font-semibold leading-snug text-sambal">Pesanan dibatalkan</p>
            ) : needsWhatsapp ? (
              <p className="text-2xl font-semibold leading-snug">Belum diterima toko</p>
            ) : (
              <ol className="space-y-5">
                {STEPS.map((s, i) => {
                  const done = i < current || order.status === "SELESAI";
                  const active = i === current;
                  return (
                    <li key={s.status} aria-current={active ? "step" : undefined} className={`flex items-center gap-3 leading-snug ${active ? "text-xl font-semibold lg:text-2xl" : "text-kulit-muda"}`}>
                      <span
                        aria-hidden
                        className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ${done ? "bg-jeruk text-kulit" : active ? "bg-lemon ring-4 ring-lemon/35" : "ring-[1.5px] ring-inset ring-kulit/50"}`}
                      >
                        {done && <CheckIcon />}
                      </span>
                      <span>{active ? s.now : done ? s.done : s.next}</span>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        </div>
      </section>

      <div className="space-y-6">
        {needsWhatsapp && (
          <section className="kaca rounded-[28px] p-6 lg:p-8">
            <h2 className="text-2xl font-semibold leading-snug tracking-tight">Satu langkah lagi: kirim lewat WhatsApp</h2>
            <p className="mt-2 text-kulit-muda">
              Pesananmu <strong className="font-semibold text-kulit">belum masuk ke toko</strong> sebelum pesannya dikirim. Isinya sudah tertulis, kamu tinggal tekan Kirim di WhatsApp.
            </p>
            <button type="button" onClick={() => void sendViaWhatsapp()} className="tombol tombol-wa mt-5 w-full px-4 text-lg">
              <WhatsappIcon />
              Kirim pesanan
            </button>
            {confirmError && (
              <p role="alert" className="mt-3 font-semibold text-sambal">
                {confirmError}
              </p>
            )}
          </section>
        )}

        {waiting && !needsWhatsapp && <PaymentPanel order={order} />}

        <section className="rounded-[28px] px-6 py-5 ring-1 ring-kulit/15 lg:px-8">
          <h2 className="text-lg font-semibold">Rincian</h2>
          <dl className="mt-2">
            {order.items.map((i) => (
              <div key={i.name} className="flex justify-between gap-4 py-2">
                <dt className="text-balance">
                  {i.quantity} × {i.name}
                </dt>
                <dd className="tabular-nums">{formatRupiah(i.quantity * i.unitPrice)}</dd>
              </div>
            ))}
            {order.serviceType === "DELIVERY" && (
              <div className="flex justify-between gap-4 py-2 text-kulit-muda">
                <dt>Ongkos kirim</dt>
                <dd>dikonfirmasi toko</dd>
              </div>
            )}
            <div className="mt-1 flex justify-between gap-4 border-t border-kulit/15 pt-3 text-lg font-semibold">
              <dt>Total, bayar {paymentLabel(order.paymentMethod)}</dt>
              <dd className="tabular-nums">{formatRupiah(order.total)}</dd>
            </div>
          </dl>
          {order.note && <p className="mt-3 text-kulit-muda">Catatan: {order.note}</p>}
        </section>

        <div className="flex flex-col gap-3 sm:flex-row">
          {order.shopWhatsapp && !needsWhatsapp && !cancelled && (
            <button type="button" onClick={openShopChat} className="tombol tombol-wa flex-1">
              <WhatsappIcon />
              Chat toko di WhatsApp
            </button>
          )}
          <Link href="/" className="tombol kaca flex-1">
            {cancelled || order.status === "SELESAI" ? "Pesan lagi" : "Buat pesanan lain"}
          </Link>
        </div>
      </div>
    </div>
  );
}

/** Cara membayar selama pesanan menunggu pembayaran. */
function PaymentPanel({ order }: { order: PublicOrder }) {
  const delivery = order.serviceType === "DELIVERY";
  const qris = order.paymentMethod === "QRIS";
  return (
    <section className="kaca rounded-[28px] p-6 lg:p-8">
      <h2 className="font-semibold">{qris ? "Bayar dengan QRIS" : delivery ? "Siapkan uang tunai" : "Bayar tunai di kasir"}</h2>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p className="font-tajam text-[2.5rem] font-bold leading-tight tabular-nums tracking-tight lg:text-5xl">{formatRupiah(order.total)}</p>
        {qris && <CopyAmount amount={order.total} />}
      </div>

      {!qris && (
        <p className="mt-3 text-kulit-muda">
          {delivery ? (
            "Bayar ke kurir saat pesanan sampai. Ongkos kirim dikonfirmasi oleh toko."
          ) : (
            <>
              Sebut nomor pesanan <strong className="font-semibold text-kulit">{order.number}</strong> saat membayar.
            </>
          )}
        </p>
      )}

      {qris && order.qrisImageUrl && (
        <div className="mt-5 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={order.qrisImageUrl} alt="Kode QRIS toko" className="mx-auto w-full max-w-72 rounded-2xl bg-white p-3 ring-1 ring-kulit/15" />
          <a href={order.qrisImageUrl} download="qris-biwell-shot" className="tombol kaca mt-4 w-full max-w-72">
            <DownloadIcon />
            Simpan gambar QRIS
          </a>
        </div>
      )}
      {qris && (
        <ol className="mt-5 list-decimal space-y-1.5 pl-5 text-kulit-muda marker:font-semibold marker:text-kulit">
          <li>{order.qrisImageUrl ? "Scan kodenya, atau simpan gambarnya lalu buka dari aplikasi pembayaranmu." : delivery ? "Scan QRIS yang dikirim toko." : "Scan QRIS di kasir."}</li>
          <li>Bayar tepat {formatRupiah(order.total)}.</li>
          <li>{delivery ? "Kirim bukti bayar ke WhatsApp toko. Pesanan diantar setelah pembayaran diterima." : "Tunjukkan bukti bayar ke kasir."}</li>
        </ol>
      )}
    </section>
  );
}

function CopyAmount({ amount }: { amount: number }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(String(amount));
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          /* clipboard ditolak browser: nominal tetap terbaca di layar */
        }
      }}
      className="min-h-11 rounded-full px-4 font-semibold text-jeruk-tua ring-1 ring-jeruk-tua/40"
    >
      <span aria-live="polite">
        {copied ? "Tersalin" : "Salin"}
        {!copied && <span className="sr-only"> nominal</span>}
      </span>
    </button>
  );
}
