"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { AdminOrder } from "@/server/orders";
import { formatNumber, formatRupiah } from "@/lib/money";
import { formatWibTime } from "@/lib/dates";
import { cancelOrderAction, finishOrder, payOrder, type OrderActionResult } from "@/app/warung/(panel)/actions";
import { printReceipt, type PrintSettings } from "./print";

type Props = { initial: AdminOrder[]; date: string; settings: PrintSettings & { autoPrint: boolean } };
type Tab = "MENUNGGU_BAYAR" | "LUNAS" | "LAINNYA";

const TABS: Array<{ id: Tab; label: string }> = [
  { id: "MENUNGGU_BAYAR", label: "Menunggu bayar" },
  { id: "LUNAS", label: "Lunas" },
  { id: "LAINNYA", label: "Selesai & batal" },
];

function inTab(o: AdminOrder, tab: Tab) {
  if (tab === "LAINNYA") return o.status === "SELESAI" || o.status === "BATAL";
  return o.status === tab;
}

function beep() {
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.25, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.5);
  } catch {
    /* suara tidak tersedia */
  }
}

export function OrderBoard({ initial, date, settings }: Props) {
  const [orders, setOrders] = useState(initial);
  const [tab, setTab] = useState<Tab>("MENUNGGU_BAYAR");
  const [sound, setSound] = useState(false);
  const [fresh, setFresh] = useState<Set<number>>(new Set());
  const [notice, setNotice] = useState<{ tone: "ok" | "warn" | "error"; text: string } | null>(null);
  const [paying, setPaying] = useState<AdminOrder | null>(null);
  const [busy, setBusy] = useState(false);
  const known = useRef(new Set(initial.map((o) => o.id)));
  const router = useRouter();

  const refresh = useCallback(async () => {
    try {
      const res = await fetch(`/api/warung/pesanan?date=${date}`, { cache: "no-store" });
      if (res.status === 401) return router.replace("/warung/login");
      if (!res.ok) return;
      const data: { orders: AdminOrder[] } = await res.json();
      const added = data.orders.filter((o) => !known.current.has(o.id)).map((o) => o.id);
      if (added.length > 0) {
        added.forEach((id) => known.current.add(id));
        setFresh((prev) => new Set([...prev, ...added]));
        if (sound) beep();
      }
      setOrders(data.orders);
    } catch {
      /* koneksi putus sebentar */
    }
  }, [date, sound, router]);

  useEffect(() => {
    const t = setInterval(refresh, 5000);
    return () => clearInterval(t);
  }, [refresh]);

  function apply(result: OrderActionResult, okText: string) {
    if (result.error) return setNotice({ tone: "error", text: result.error });
    if (result.order) setOrders((prev) => prev.map((o) => (o.id === result.order!.id ? result.order! : o)));
    if (result.warnings?.length) setNotice({ tone: "warn", text: result.warnings.join(". ") });
    else setNotice({ tone: "ok", text: okText });
    return result.order;
  }

  async function act(fn: () => Promise<OrderActionResult>, okText: string) {
    setBusy(true);
    try {
      return apply(await fn(), okText);
    } finally {
      setBusy(false);
    }
  }

  async function confirmPaid(order: AdminOrder, cash: number | null) {
    const updated = await act(() => payOrder(order.id, cash), `Pesanan ${order.number} lunas`);
    if (updated) {
      setPaying(null);
      if (settings.autoPrint) printReceipt(updated, settings);
    }
  }

  const visible = orders.filter((o) => inTab(o, tab));

  return (
    <div className="px-4 py-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-extrabold tracking-tight">Pesanan hari ini</h1>
        <button
          type="button"
          onClick={() => {
            setSound((s) => !s);
            if (!sound) beep();
          }}
          className={`ml-auto rounded-xl border-2 px-3 py-1.5 text-sm font-semibold ${sound ? "border-daun bg-daun-muda text-daun-tua" : "border-garis bg-white"}`}
        >
          {sound ? "Suara pesanan baru: nyala" : "Aktifkan suara pesanan baru"}
        </button>
      </div>

      <div role="tablist" className="mt-4 flex gap-2 overflow-x-auto">
        {TABS.map((t) => {
          const n = orders.filter((o) => inTab(o, t.id)).length;
          return (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`shrink-0 rounded-xl px-4 py-2 font-semibold ${tab === t.id ? "bg-tinta text-white" : "bg-white border border-garis"}`}
            >
              {t.label} <span className="tabular-nums opacity-70">{n}</span>
            </button>
          );
        })}
      </div>

      {notice && (
        <p
          role="status"
          className={`mt-4 rounded-xl px-4 py-3 font-semibold ${
            notice.tone === "ok" ? "bg-daun-muda text-daun-tua" : notice.tone === "warn" ? "bg-kunyit-muda text-tinta" : "bg-sambal-muda text-sambal"
          }`}
        >
          {notice.text}
        </p>
      )}

      {visible.length === 0 ? (
        <p className="mt-10 text-center text-abu">
          {tab === "MENUNGGU_BAYAR" ? "Belum ada pesanan yang menunggu bayar. Pesanan baru muncul otomatis." : "Belum ada pesanan di sini."}
        </p>
      ) : (
        <ul className="mt-4 grid gap-3 md:grid-cols-2">
          {visible.map((o) => (
            <li
              key={o.id}
              onClick={() => fresh.has(o.id) && setFresh((p) => new Set([...p].filter((x) => x !== o.id)))}
              className={`rounded-2xl bg-white border-2 p-4 ${fresh.has(o.id) ? "border-kunyit" : "border-garis"}`}
            >
              <div className="flex items-start gap-3">
                <span className="rounded-xl bg-kunyit px-3 py-1 text-2xl font-extrabold tabular-nums">{o.number}</span>
                <span className="flex-1 min-w-0">
                  <span className="block text-lg font-bold truncate">{o.customerName}</span>
                  <span className="block text-sm text-abu">
                    {o.serviceType === "DINE_IN" ? "Makan di tempat" : "Dibungkus"}, {formatWibTime(new Date(o.createdAt))}
                    {o.source === "KASIR" ? ", dibuat kasir" : ""}
                  </span>
                </span>
                <span className="text-right">
                  <span className="block text-lg font-extrabold tabular-nums">{formatRupiah(o.total)}</span>
                  <span className={`text-sm font-bold ${o.paymentMethod === "QRIS" ? "text-daun" : "text-tinta"}`}>{o.paymentMethod === "CASH" ? "Cash" : "QRIS"}</span>
                </span>
              </div>
              <ul className="mt-3 text-[15px]">
                {o.items.map((i) => (
                  <li key={i.menuId} className="flex justify-between">
                    <span>
                      {i.quantity} × {i.menuName}
                    </span>
                    <span className="tabular-nums text-abu">{formatNumber(i.quantity * i.unitPrice)}</span>
                  </li>
                ))}
              </ul>
              {o.note && <p className="mt-3 rounded-lg bg-kunyit-muda px-3 py-2 font-semibold">Catatan: {o.note}</p>}
              {o.status === "BATAL" && <p className="mt-3 font-semibold text-sambal">Dibatalkan</p>}
              <div className="mt-4 flex flex-wrap gap-2">
                {o.status === "MENUNGGU_BAYAR" && (
                  <>
                    <button disabled={busy} onClick={() => setPaying(o)} className="flex-1 rounded-xl bg-daun px-4 py-3 font-bold text-white disabled:opacity-60">
                      Lunas
                    </button>
                    <button
                      disabled={busy}
                      onClick={() => confirm(`Batalkan pesanan ${o.number} atas nama ${o.customerName}?`) && act(() => cancelOrderAction(o.id), `Pesanan ${o.number} dibatalkan`)}
                      className="rounded-xl border-2 border-garis px-4 py-3 font-semibold text-sambal"
                    >
                      Batal
                    </button>
                  </>
                )}
                {o.status === "LUNAS" && (
                  <button disabled={busy} onClick={() => act(() => finishOrder(o.id), `Pesanan ${o.number} selesai`)} className="flex-1 rounded-xl bg-daun px-4 py-3 font-bold text-white disabled:opacity-60">
                    Selesai
                  </button>
                )}
                {o.status !== "BATAL" && (
                  <button onClick={() => printReceipt(o, settings)} className="rounded-xl border-2 border-garis px-4 py-3 font-semibold">
                    Cetak
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {paying && <PayDialog order={paying} busy={busy} onClose={() => setPaying(null)} onConfirm={(cash) => confirmPaid(paying, cash)} />}
    </div>
  );
}

function PayDialog({ order, busy, onClose, onConfirm }: { order: AdminOrder; busy: boolean; onClose: () => void; onConfirm: (cash: number | null) => void }) {
  const [cash, setCash] = useState("");
  const amount = Number(cash.replace(/\D/g, "")) || 0;
  const isCash = order.paymentMethod === "CASH";
  return (
    <div role="dialog" aria-modal aria-label={`Bayar pesanan ${order.number}`} className="fixed inset-0 z-10 grid place-items-end sm:place-items-center bg-black/40">
      <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white p-6">
        <h2 className="text-xl font-extrabold">
          Tandai lunas {order.number}
        </h2>
        <p className="mt-1 text-abu">
          {order.customerName}, {isCash ? "Cash" : "QRIS"}
        </p>
        <p className="mt-4 text-3xl font-extrabold tabular-nums">{formatRupiah(order.total)}</p>
        {isCash ? (
          <label className="mt-4 block">
            <span className="font-semibold">Uang diterima</span>
            <span className="text-abu"> (boleh dikosongkan)</span>
            <input
              autoFocus
              inputMode="numeric"
              value={cash}
              onChange={(e) => setCash(e.target.value)}
              className="mt-1 w-full rounded-xl border-2 border-garis px-4 py-3 text-2xl tabular-nums focus:border-daun outline-none"
            />
            <span className="mt-2 flex flex-wrap gap-2">
              {[order.total, Math.ceil(order.total / 10000) * 10000, Math.ceil(order.total / 50000) * 50000, 100000]
                .filter((v, i, a) => v >= order.total && a.indexOf(v) === i)
                .map((v) => (
                  <button key={v} type="button" onClick={() => setCash(String(v))} className="rounded-lg bg-nasi border border-garis px-3 py-1.5 font-semibold tabular-nums">
                    {formatNumber(v)}
                  </button>
                ))}
            </span>
            {amount > 0 && (
              <span className={`mt-3 block text-xl font-bold ${amount < order.total ? "text-sambal" : "text-daun"}`}>
                {amount < order.total ? `Kurang ${formatRupiah(order.total - amount)}` : `Kembalian ${formatRupiah(amount - order.total)}`}
              </span>
            )}
          </label>
        ) : (
          <p className="mt-4 rounded-xl bg-kunyit-muda px-4 py-3">Pastikan dana QRIS sebesar {formatRupiah(order.total)} sudah masuk di mutasi sebelum menandai lunas.</p>
        )}
        <div className="mt-6 flex gap-2">
          <button type="button" onClick={onClose} className="rounded-xl border-2 border-garis px-5 py-3 font-semibold">
            Kembali
          </button>
          <button
            type="button"
            disabled={busy || (isCash && amount > 0 && amount < order.total)}
            onClick={() => onConfirm(isCash && amount > 0 ? amount : null)}
            className="flex-1 rounded-xl bg-daun px-5 py-3 text-lg font-bold text-white disabled:opacity-50"
          >
            {busy ? "Menyimpan…" : "Lunas"}
          </button>
        </div>
      </div>
    </div>
  );
}
