"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { PublicOrder } from "@/server/orders";
import { formatRupiah } from "@/lib/money";
import { serviceLabel } from "@/lib/service";
import { buyerToShopMessage, waLink } from "@/lib/whatsapp";
import { clearCart } from "./OrderForm";

const STATUS: Record<PublicOrder["status"], { label: string; tone: string }> = {
  MENUNGGU_BAYAR: { label: "Menunggu bayar", tone: "bg-white text-tinta" },
  LUNAS: { label: "Lunas, pesanan sedang disiapkan", tone: "bg-daun text-white" },
  SELESAI: { label: "Selesai, selamat menikmati", tone: "bg-daun-tua text-white" },
  BATAL: { label: "Dibatalkan", tone: "bg-sambal text-white" },
};

export function OrderStatusLive({ token, initial }: { token: string; initial: PublicOrder }) {
  const [order, setOrder] = useState(initial);

  useEffect(() => clearCart("pembeli"), []);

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

  const status = STATUS[order.status];
  const waiting = order.status === "MENUNGGU_BAYAR";
  // Pesan lewat WhatsApp yang belum dikirim: pesanan belum masuk ke toko.
  const needsWhatsapp = order.viaWhatsapp && !order.whatsappConfirmed;
  const [confirmError, setConfirmError] = useState<string | null>(null);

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

  if (needsWhatsapp && order.status !== "BATAL") {
    return (
      <div className="px-4 pt-6 pb-12">
        <div className="rounded-3xl border-2 border-[#1f8f4e] bg-white px-5 py-6">
          <p className="font-semibold text-[#1f8f4e]">Langkah terakhir</p>
          <h1 className="mt-1 text-2xl font-extrabold leading-snug">Kirim pesanan {order.number} lewat WhatsApp</h1>
          <p className="mt-2 text-abu">
            Pesananmu <strong className="text-tinta">belum diterima toko</strong> sebelum kamu menekan tombol di bawah dan mengirim pesannya di WhatsApp.
          </p>
          <button
            type="button"
            onClick={() => void sendViaWhatsapp()}
            className="mt-5 flex w-full items-center justify-center gap-3 rounded-2xl bg-[#1f8f4e] py-4 text-lg font-bold text-white active:brightness-95"
          >
            <svg viewBox="0 0 24 24" aria-hidden className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
              <path d="M4 20l1.3-3.9A8 8 0 1 1 8 19.1z" />
              <path d="M9 9.5c.3 1.8 1.7 3.4 3.6 4.2l1.2-1.1 1.7.8-.4 1.6c-3.1.2-6.6-2.8-6.9-6l1.6-.5.8 1.7z" fill="currentColor" stroke="none" />
            </svg>
            Kirim pesanan lewat WhatsApp
          </button>
          {confirmError && (
            <p role="alert" className="mt-3 font-semibold text-sambal">
              {confirmError}
            </p>
          )}
          <p className="mt-3 text-sm text-abu">Di WhatsApp, pesan sudah terisi otomatis. Tinggal tekan Kirim.</p>
        </div>

        <section className="mt-6 rounded-2xl bg-white border border-garis">
          <h2 className="px-4 pt-3 font-bold">Rincian</h2>
          <ul className="divide-y divide-garis">
            {order.items.map((i) => (
              <li key={i.name} className="flex justify-between gap-3 px-4 py-2">
                <span>
                  {i.quantity} × {i.name}
                </span>
                <span className="tabular-nums">{formatRupiah(i.quantity * i.unitPrice)}</span>
              </li>
            ))}
            <li className="flex justify-between px-4 py-3 font-extrabold">
              <span>Total ({order.paymentMethod === "CASH" ? "Cash" : "QRIS"})</span>
              <span className="tabular-nums">{formatRupiah(order.total)}</span>
            </li>
          </ul>
          {order.note && <p className="border-t border-garis px-4 py-3 text-abu">Catatan: {order.note}</p>}
        </section>
      </div>
    );
  }

  return (
    <div className="px-4 pt-6 pb-12">
      <div className="relative rounded-3xl bg-kunyit px-6 pt-6 pb-8 text-tinta shadow-[0_2px_0_#c99600]">
        <p className="font-semibold">Nomor pesanan</p>
        <p className="text-7xl font-extrabold leading-none tracking-tight tabular-nums">{order.number}</p>
        <p className="mt-3 text-lg font-semibold">{order.customerName}</p>
        <p>{serviceLabel(order.serviceType)}</p>
        {order.deliveryAddress && <p className="mt-1 text-sm text-abu">{order.deliveryAddress}</p>}
        <div
          aria-hidden
          className="absolute inset-x-6 -bottom-[5px] h-[10px] bg-[radial-gradient(circle,var(--color-nasi)_4px,transparent_5px)] bg-[length:16px_10px]"
        />
      </div>

      <p aria-live="polite" className={`mt-6 rounded-2xl border-2 border-garis px-4 py-3 text-lg font-bold ${status.tone}`}>
        {status.label}
      </p>

      {waiting && order.paymentMethod === "CASH" && (
        <p className="mt-3 text-lg">
          {order.serviceType === "DELIVERY" ? (
            <>
              Siapkan <strong className="tabular-nums">{formatRupiah(order.total)}</strong> untuk dibayar tunai ke kurir. Ongkos kirim dikonfirmasi oleh toko.
            </>
          ) : (
            <>
              Silakan bayar <strong className="tabular-nums">{formatRupiah(order.total)}</strong> di kasir dengan menyebut nomor pesanan{" "}
              <strong>{order.number}</strong>.
            </>
          )}
        </p>
      )}
      {waiting && order.paymentMethod === "QRIS" && (
        <div className="mt-3">
          <p className="text-lg">
            {order.serviceType === "DELIVERY" ? (
              <>
                Scan QRIS {order.qrisImageUrl ? "di bawah ini" : "yang dikirim toko"}, bayar <strong className="tabular-nums">{formatRupiah(order.total)}</strong>, lalu kirim
                bukti bayar ke WhatsApp toko. Pesanan diantar setelah pembayaran diterima.
              </>
            ) : (
              <>
                Scan QRIS {order.qrisImageUrl ? "di bawah ini atau di kasir" : "di kasir"}, bayar <strong className="tabular-nums">{formatRupiah(order.total)}</strong>, lalu
                tunjukkan bukti bayar ke kasir.
              </>
            )}
          </p>
          {order.qrisImageUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={order.qrisImageUrl} alt="QRIS toko" className="mt-4 mx-auto w-full max-w-xs rounded-2xl border border-garis bg-white p-3" />
          )}
        </div>
      )}

      {order.shopWhatsapp && order.status !== "BATAL" && (
        <button
          type="button"
          onClick={openShopChat}
          className="mt-6 flex w-full items-center justify-center gap-3 rounded-2xl bg-[#1f8f4e] py-4 text-lg font-bold text-white active:brightness-95"
        >
          <svg viewBox="0 0 24 24" aria-hidden className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
            <path d="M4 20l1.3-3.9A8 8 0 1 1 8 19.1z" />
            <path d="M9 9.5c.3 1.8 1.7 3.4 3.6 4.2l1.2-1.1 1.7.8-.4 1.6c-3.1.2-6.6-2.8-6.9-6l1.6-.5.8 1.7z" fill="currentColor" stroke="none" />
          </svg>
          Chat toko di WhatsApp
        </button>
      )}

      <section className="mt-6 rounded-2xl bg-white border border-garis">
        <h2 className="px-4 pt-3 font-bold">Rincian</h2>
        <ul className="divide-y divide-garis">
          {order.items.map((i) => (
            <li key={i.name} className="flex justify-between gap-3 px-4 py-2">
              <span>
                {i.quantity} × {i.name}
              </span>
              <span className="tabular-nums">{formatRupiah(i.quantity * i.unitPrice)}</span>
            </li>
          ))}
          <li className="flex justify-between px-4 py-3 font-extrabold">
            <span>Total ({order.paymentMethod === "CASH" ? "Cash" : "QRIS"})</span>
            <span className="tabular-nums">{formatRupiah(order.total)}</span>
          </li>
        </ul>
        {order.note && <p className="border-t border-garis px-4 py-3 text-abu">Catatan: {order.note}</p>}
      </section>

      <Link href="/" className="mt-8 block rounded-2xl border-2 border-daun py-4 text-center text-lg font-bold text-daun active:bg-daun-muda">
        Kembali ke beranda
      </Link>
    </div>
  );
}
