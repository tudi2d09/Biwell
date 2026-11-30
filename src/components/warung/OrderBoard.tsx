"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { AdminOrder } from "@/server/orders";
import { formatNumber, formatRupiah } from "@/lib/money";
import { formatWibTime, wibDate } from "@/lib/dates";
import { serviceLabel } from "@/lib/service";
import { cancelOrderAction, finishOrder, payOrder, type OrderActionResult } from "@/app/toko/(panel)/actions";
import { printReceipt, type PrintSettings } from "./print";
import { audioUnlocked, playOrderSound, unlockAudio, useSoundPrefs } from "./order-sound";
import { usePrintOnArrival } from "./print-prefs";
import { formatWaNumber, readyMessage, waLink } from "@/lib/whatsapp";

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

export function OrderBoard({ initial, date: initialDate, settings }: Props) {
  const [orders, setOrders] = useState(initial);
  const [date, setDate] = useState(initialDate);
  const [tab, setTab] = useState<Tab>("MENUNGGU_BAYAR");
  const { prefs: sound, loaded: soundLoaded, save: saveSound } = useSoundPrefs();
  // true bila suara nyala tapi browser belum mengizinkan (perlu satu ketukan di layar).
  const [needTap, setNeedTap] = useState(false);
  const soundRef = useRef(sound);
  const [printOnArrival, setPrintOnArrival] = usePrintOnArrival();
  const printOnArrivalRef = useRef(printOnArrival);
  const settingsRef = useRef(settings);
  // Pesanan yang struknya baru dikirim otomatis, untuk tombol "cetak ulang" bila struk tidak keluar.
  const [autoPrinted, setAutoPrinted] = useState<AdminOrder[]>([]);
  const [fresh, setFresh] = useState<Set<number>>(new Set());
  const [notice, setNotice] = useState<{ tone: "ok" | "warn" | "error"; text: string } | null>(null);
  const [paying, setPaying] = useState<AdminOrder | null>(null);
  const [payError, setPayError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const known = useRef(new Set(initial.map((o) => o.id)));
  const inFlight = useRef(false);
  // Naik setiap kali kasir melakukan aksi; hasil polling yang dimulai sebelumnya dibuang.
  const actionSeq = useRef(0);
  const router = useRouter();

  useEffect(() => {
    soundRef.current = sound;
  }, [sound]);

  useEffect(() => {
    printOnArrivalRef.current = printOnArrival;
  }, [printOnArrival]);

  // Setelah halaman dimuat ulang, browser memblokir suara sampai layar disentuh sekali.
  useEffect(() => {
    if (!soundLoaded || !sound.enabled || sound.sound === "sendiri") return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- status izin audio hanya bisa dibaca di browser
    setNeedTap(!audioUnlocked());
  }, [soundLoaded, sound.enabled, sound.sound]);

  useEffect(() => {
    const onTap = () => {
      unlockAudio();
      setNeedTap(false);
    };
    window.addEventListener("pointerdown", onTap);
    window.addEventListener("keydown", onTap);
    return () => {
      window.removeEventListener("pointerdown", onTap);
      window.removeEventListener("keydown", onTap);
    };
  }, []);

  const refresh = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    const seq = actionSeq.current;
    try {
      // Tanggal dihitung ulang setiap kali agar papan ikut berganti hari setelah tengah malam WITA.
      const today = wibDate(new Date());
      const res = await fetch(`/api/toko/pesanan?date=${today}`, { cache: "no-store" });
      if (res.status === 401) return router.replace("/toko/login");
      if (!res.ok || seq !== actionSeq.current) return;
      const data: { orders: AdminOrder[] } = await res.json();
      if (seq !== actionSeq.current) return;
      const added = data.orders.filter((o) => !known.current.has(o.id)).map((o) => o.id);
      if (added.length > 0) {
        added.forEach((id) => known.current.add(id));
        setFresh((prev) => new Set([...prev, ...added]));
        const prefs = soundRef.current;
        if (prefs.enabled) void playOrderSound(prefs).then((ok) => !ok && setNeedTap(true));
        if (printOnArrivalRef.current) {
          // Cetak satu per satu dengan jeda agar aplikasi RawBT sempat memproses tiap struk.
          const newOrders = data.orders.filter((o) => added.includes(o.id)).reverse();
          newOrders.forEach((o, i) => setTimeout(() => printReceipt(o, settingsRef.current), i * 3000));
          setAutoPrinted(newOrders);
        }
      }
      setDate(today);
      setOrders(data.orders);
    } catch {
      /* koneksi putus sebentar: coba lagi di putaran berikutnya */
    } finally {
      inFlight.current = false;
    }
  }, [router]);

  useEffect(() => {
    const t = setInterval(refresh, 5000);
    return () => clearInterval(t);
  }, [refresh]);

  async function run(fn: () => Promise<OrderActionResult>): Promise<OrderActionResult> {
    actionSeq.current += 1;
    setBusy(true);
    try {
      const result = await fn();
      if (result.order) setOrders((prev) => prev.map((o) => (o.id === result.order!.id ? result.order! : o)));
      return result;
    } catch {
      return { error: "Koneksi bermasalah, pesanan belum tentu tersimpan. Periksa lagi sebentar." };
    } finally {
      setBusy(false);
    }
  }

  async function act(fn: () => Promise<OrderActionResult>, okText: string) {
    const result = await run(fn);
    if (result.error) setNotice({ tone: "error", text: result.error });
    else setNotice({ tone: result.warnings?.length ? "warn" : "ok", text: result.warnings?.length ? result.warnings.join(". ") : okText });
  }

  /** Selesai: buka WhatsApp pembeli dengan pesan "sudah siap" (dalam ketukan yang sama), lalu simpan status. */
  function finishAndNotify(o: AdminOrder) {
    if (o.customerPhone) {
      const text = readyMessage(
        { ...o, items: o.items.map((i) => ({ name: i.menuName, quantity: i.quantity })) },
        settings.shopName,
      );
      // Dibuka langsung di dalam ketukan agar tidak diblokir browser.
      window.open(waLink(o.customerPhone, text), "_blank", "noopener");
    }
    void act(
      () => finishOrder(o.id),
      o.customerPhone ? `Pesanan ${o.number} selesai. Tekan Kirim di WhatsApp untuk mengabari pembeli.` : `Pesanan ${o.number} selesai`,
    );
  }

  async function confirmPaid(order: AdminOrder, cash: number | null) {
    setPayError(null);
    const result = await run(() => payOrder(order.id, cash));
    if (result.error) {
      if (result.error === "Pesanan sudah diproses") {
        // Tap sebelumnya ternyata sudah tersimpan: tutup dialog dan muat ulang daftar.
        setPaying(null);
        setNotice({ tone: "warn", text: `Pesanan ${order.number} sudah lunas sebelumnya. Tekan Cetak bila struk belum keluar.` });
        void refresh();
      } else {
        setPayError(result.error);
      }
      return;
    }
    setPaying(null);
    setNotice({
      tone: result.warnings?.length ? "warn" : "ok",
      text: result.warnings?.length ? result.warnings.join(". ") : `Pesanan ${order.number} lunas`,
    });
    // Bila cetak saat pesanan masuk aktif, struk sudah keluar sebelumnya; tidak dicetak lagi saat Lunas.
    if (result.order && settings.autoPrint && !printOnArrival) printReceipt(result.order, settings);
  }

  const visible = orders.filter((o) => inTab(o, tab));

  return (
    <div className="px-4 py-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-extrabold tracking-tight">
          Pesanan hari ini <span className="text-base font-semibold text-abu">{date.split("-").reverse().join("/")}</span>
        </h1>
        <span className="ml-auto flex items-center gap-2">
          <button
            type="button"
            aria-pressed={sound.enabled}
            onClick={() => {
              const enabled = !sound.enabled;
              saveSound({ enabled });
              if (enabled) {
                unlockAudio();
                void playOrderSound(sound);
              }
            }}
            className={`rounded-xl border-2 px-3 py-1.5 text-sm font-semibold ${sound.enabled ? "border-daun bg-daun-muda text-daun-tua" : "border-garis bg-white"}`}
          >
            {sound.enabled ? "Suara pesanan baru: nyala" : "Aktifkan suara pesanan baru"}
          </button>
          <Link href="/toko/pengaturan#suara" className="text-sm font-semibold text-daun underline-offset-2 hover:underline">
            Ganti suara
          </Link>
        </span>
      </div>

      <label className="mt-3 flex items-start gap-3 rounded-xl border border-garis bg-white px-4 py-3">
        <input
          type="checkbox"
          checked={printOnArrival}
          onChange={(e) => setPrintOnArrival(e.target.checked)}
          className="mt-1 h-5 w-5 accent-daun"
        />
        <span>
          <span className="block font-semibold">Cetak struk otomatis saat pesanan masuk</span>
          <span className="block text-sm text-abu">
            {printOnArrival
              ? "Nyala: struk langsung dicetak begitu pesanan masuk, tidak dicetak lagi saat Lunas."
              : settings.autoPrint
                ? "Mati: struk dicetak saat pesanan ditandai Lunas."
                : "Mati: struk hanya dicetak saat tombol Cetak ditekan."}{" "}
            Berlaku untuk HP/tablet ini saja. Nyalakan di HP yang tersambung ke printer.
          </span>
        </span>
      </label>

      {printOnArrival && autoPrinted.length > 0 && (
        <div role="status" className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-kunyit-muda px-4 py-3">
          <span className="flex-1 font-semibold">
            Struk {autoPrinted.map((o) => o.number).join(", ")} dikirim ke printer. Tidak keluar?
          </span>
          {autoPrinted.map((o) => (
            <button key={o.id} type="button" onClick={() => printReceipt(o, settings)} className="rounded-lg bg-daun px-3 py-1.5 font-bold text-white">
              Cetak {o.number}
            </button>
          ))}
          <button type="button" onClick={() => setAutoPrinted([])} className="rounded-lg px-2 py-1.5 text-sm font-semibold text-abu">
            Tutup
          </button>
        </div>
      )}

      {sound.enabled && needTap && (
        <p role="status" className="mt-3 rounded-xl bg-kunyit-muda px-4 py-3 font-semibold">
          Ketuk di mana saja pada layar agar suara pesanan baru bisa berbunyi.
        </p>
      )}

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
                  <span className="flex items-center gap-2">
                    <span className="text-lg font-bold truncate">{o.customerName}</span>
                    {o.viaWhatsapp && <span className="shrink-0 rounded-md bg-[#1f8f4e] px-1.5 py-0.5 text-xs font-bold text-white">WA</span>}
                  </span>
                  <span className="block text-sm text-abu">
                    {serviceLabel(o.serviceType)}, {formatWibTime(new Date(o.createdAt))}
                    {o.source === "KASIR" ? ", dibuat kasir" : ""}
                  </span>
                  {o.customerPhone && (
                    <a
                      href={`https://wa.me/${o.customerPhone}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm font-semibold text-daun underline-offset-2 hover:underline"
                    >
                      WA {formatWaNumber(o.customerPhone)}
                    </a>
                  )}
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
              {o.deliveryAddress && <p className="mt-3 rounded-lg bg-nasi px-3 py-2"><span className="font-semibold">Antar ke:</span> {o.deliveryAddress}</p>}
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
                  <button disabled={busy} onClick={() => finishAndNotify(o)} className="flex-1 rounded-xl bg-daun px-4 py-3 font-bold text-white disabled:opacity-60">
                    {o.customerPhone ? "Selesai & kabari WA" : "Selesai"}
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

      {paying && (
        <PayDialog
          order={paying}
          busy={busy}
          error={payError}
          onClose={() => {
            setPaying(null);
            setPayError(null);
          }}
          onConfirm={(cash) => confirmPaid(paying, cash)}
        />
      )}
    </div>
  );
}

function PayDialog({
  order,
  busy,
  error,
  onClose,
  onConfirm,
}: {
  order: AdminOrder;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: (cash: number | null) => void;
}) {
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
        {error && (
          <p role="alert" className="mt-4 rounded-xl bg-sambal-muda px-4 py-3 font-semibold text-sambal">
            {error}
          </p>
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
