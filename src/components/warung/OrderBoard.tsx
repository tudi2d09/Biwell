"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { AdminOrder } from "@/server/orders";
import { formatRupiah } from "@/lib/money";
import { formatDay, formatWibTime, wibDate } from "@/lib/dates";
import { serviceLabel } from "@/lib/service";
import { cancelOrderAction, finishOrder, payOrder, type OrderActionResult } from "@/app/toko/(panel)/actions";
import { printReceipt, type PrintSettings } from "./print";
import { audioUnlocked, playOrderSound, unlockAudio, useSoundPrefs } from "./order-sound";
import { usePrintOnArrival } from "./print-prefs";
import { formatWaNumber, readyMessage, waLink } from "@/lib/whatsapp";
import { Bottle } from "@/components/Bottle";
import { BellIcon, ChevronIcon, PrintIcon, WhatsappIcon } from "@/components/icons";
import { expandBottles, sizeSummary } from "@/lib/sizes";
import { BottleRow } from "./BottleRow";
import { PayDialog } from "./PayDialog";

type Props = {
  initial: AdminOrder[];
  date: string;
  settings: PrintSettings & { autoPrint: boolean };
  /** Saklar buka/tutup toko, ditaruh bersama pengaturan perangkat ini. */
  shopToggle: React.ReactNode;
};
type Tab = "MENUNGGU_BAYAR" | "LUNAS" | "LAINNYA";

const TABS: Array<{ id: Tab; label: string }> = [
  { id: "MENUNGGU_BAYAR", label: "Menunggu bayar" },
  { id: "LUNAS", label: "Lunas" },
  { id: "LAINNYA", label: "Selesai & batal" },
];

const EMPTY: Record<Tab, string> = {
  MENUNGGU_BAYAR: "Belum ada yang menunggu bayar. Pesanan baru muncul sendiri di sini.",
  LUNAS: "Tidak ada botol yang perlu disiapkan.",
  LAINNYA: "Belum ada pesanan yang selesai hari ini.",
};

const bottlesOf = (o: AdminOrder) => o.items.reduce((n, i) => n + i.quantity, 0);

function inTab(o: AdminOrder, tab: Tab) {
  if (tab === "LAINNYA") return o.status === "SELESAI" || o.status === "BATAL";
  return o.status === tab;
}

export function OrderBoard({ initial, date: initialDate, settings, shopToggle }: Props) {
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
  const bottles = visible.reduce((n, o) => n + bottlesOf(o), 0);

  return (
    <div className="toko-isi">
      <h1>Pesanan hari ini</h1>
      <p className="mb-4 mt-1.5 text-kulit-muda md:mb-6">{formatDay(date, "hari")}</p>

      <div className="papan">
        <div className="papan-samping panel px-4 py-3.5 lg:p-5">
          {shopToggle}
          <details className="group mt-2 border-t border-kulit/12 pt-1 lg:mt-4 lg:pt-3">
            <summary className="flex min-h-11 list-none items-center justify-between gap-2 text-[0.9375rem] font-medium [&::-webkit-details-marker]:hidden">
              <span className="flex flex-wrap gap-x-4 gap-y-1.5">
                <span className="flex items-center gap-1.5 whitespace-nowrap">
                  <BellIcon off={!sound.enabled} /> Suara {sound.enabled ? "nyala" : "mati"}
                </span>
                <span className="flex items-center gap-1.5 whitespace-nowrap">
                  <PrintIcon /> Cetak masuk {printOnArrival ? "nyala" : "mati"}
                </span>
              </span>
              <ChevronIcon className="h-5 w-5 transition-transform duration-200 group-open:rotate-180" />
            </summary>
            <div className="grid gap-1 pb-2">
              <label className="baris-saklar">
                Suara pesanan baru
                <input
                  type="checkbox"
                  role="switch"
                  checked={sound.enabled}
                  onChange={(e) => {
                    const enabled = e.target.checked;
                    saveSound({ enabled });
                    if (enabled) {
                      unlockAudio();
                      void playOrderSound(sound);
                    }
                  }}
                  className="saklar"
                />
              </label>
              <p className="text-[0.9375rem]">
                <Link href="/toko/pengaturan#suara" className="tautan inline-flex min-h-11 items-center">
                  Ganti suara
                </Link>
              </p>
              <label className="baris-saklar">
                Cetak struk saat pesanan masuk
                <input type="checkbox" role="switch" checked={printOnArrival} onChange={(e) => setPrintOnArrival(e.target.checked)} className="saklar" />
              </label>
              <p className="text-[0.9375rem] leading-snug text-kulit-muda">
                {printOnArrival
                  ? "Struk langsung dicetak begitu pesanan masuk, tidak dicetak lagi saat Lunas."
                  : settings.autoPrint
                    ? "Struk dicetak saat pesanan ditandai Lunas."
                    : "Struk hanya dicetak saat tombol Cetak ditekan."}{" "}
                Berlaku untuk HP/tablet ini saja. Nyalakan di HP yang tersambung ke printer.
              </p>
              <p className="text-[0.9375rem]">
                <Link href="/toko/pengaturan#jadwal" className="tautan inline-flex min-h-11 items-center">
                  Atur jam buka otomatis
                </Link>
              </p>
            </div>
          </details>
        </div>

        <div className="grid min-w-0 gap-4">
          {sound.enabled && needTap && (
            <p role="status" className="kabar kabar-ingat">
              Ketuk di mana saja pada layar agar suara pesanan baru bisa berbunyi.
            </p>
          )}

          {printOnArrival && autoPrinted.length > 0 && (
            <div role="status" className="kabar kabar-ingat flex flex-wrap items-center gap-2">
              <span className="flex-1 basis-60">Struk {autoPrinted.map((o) => o.number).join(", ")} dikirim ke printer. Tidak keluar?</span>
              {autoPrinted.map((o) => (
                <button key={o.id} type="button" onClick={() => printReceipt(o, settings)} className="tombol tombol-jeruk tombol-kecil">
                  <PrintIcon /> Cetak {o.number}
                </button>
              ))}
              <button type="button" onClick={() => setAutoPrinted([])} className="tombol tombol-garis tombol-kecil">
                Tutup
              </button>
            </div>
          )}

          <div role="tablist" aria-label="Status pesanan" className="tab-status">
            {TABS.map((t) => (
              <button key={t.id} type="button" role="tab" id={`tab-${t.id}`} aria-controls="daftar-pesanan" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>
                <b>{orders.filter((o) => inTab(o, t.id)).length}</b>
                {t.label}
              </button>
            ))}
          </div>

          {notice && (
            <p role={notice.tone === "error" ? "alert" : "status"} className={`kabar ${notice.tone === "ok" ? "kabar-ok" : notice.tone === "warn" ? "kabar-ingat" : "kabar-salah"}`}>
              {notice.text}
            </p>
          )}

          <div role="tabpanel" id="daftar-pesanan" aria-labelledby={`tab-${tab}`}>
            {visible.length === 0 ? (
              <div className="grid justify-items-center gap-4 px-4 py-10 text-center text-kulit-muda">
                <Bottle level={tab === "LAINNYA" ? 0 : 0.12} className="h-32" />
                <p className="max-w-xs">{EMPTY[tab]}</p>
              </div>
            ) : tab === "LAINNYA" ? (
              <ul className="divide-y divide-kulit/12">
                {visible.map((o) => (
                  <DoneRow key={o.id} order={o} today={date} onPrint={() => printReceipt(o, settings)} />
                ))}
              </ul>
            ) : (
              <>
                {tab === "LUNAS" && (
                  <p className="mb-3 text-lg">
                    Siapkan <strong className="font-semibold">{bottles} botol</strong> untuk {visible.length} pesanan.
                  </p>
                )}
                <ul className="tiket-daftar">
                  {visible.map((o) => (
                    <Ticket
                      key={o.id}
                      order={o}
                      today={date}
                      fresh={fresh.has(o.id)}
                      busy={busy}
                      onSeen={() => setFresh((p) => new Set([...p].filter((x) => x !== o.id)))}
                      onPay={() => setPaying(o)}
                      onCancel={() => confirm(`Batalkan pesanan ${o.number} atas nama ${o.customerName}?`) && act(() => cancelOrderAction(o.id), `Pesanan ${o.number} dibatalkan`)}
                      onFinish={() => finishAndNotify(o)}
                      onPrint={() => printReceipt(o, settings)}
                    />
                  ))}
                </ul>
              </>
            )}
          </div>
        </div>
      </div>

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

type TicketProps = {
  order: AdminOrder;
  /** Tanggal papan (WITA). */
  today: string;
  fresh: boolean;
  busy: boolean;
  onSeen: () => void;
  onPay: () => void;
  onCancel: () => void;
  onFinish: () => void;
  onPrint: () => void;
};

/** Jam pesanan; pesanan dari hari sebelumnya diberi tanggal karena nomornya mulai dari #001 lagi tiap hari. */
function OrderTime({ order: o, today }: { order: AdminOrder; today: string }) {
  const time = formatWibTime(new Date(o.createdAt));
  if (o.businessDate === today) return <>{time}</>;
  return (
    <strong className="font-semibold text-jeruk-tua">
      {formatDay(o.businessDate, "pendek")}, {time}
    </strong>
  );
}

/** Pesanan yang masih harus dikerjakan. */
function Ticket({ order: o, today, fresh, busy, onSeen, onPay, onCancel, onFinish, onPrint }: TicketProps) {
  const waiting = o.status === "MENUNGGU_BAYAR";
  return (
    <li onClick={() => fresh && onSeen()} data-baru={fresh || undefined} className="tiket">
      <div className="flex items-baseline gap-3">
        <span className="tiket-nomor">{o.number}</span>
        <span className="min-w-0 flex-1 truncate text-lg font-semibold">{o.customerName}</span>
        <span className="whitespace-nowrap tabular-nums text-kulit-muda">
          <OrderTime order={o} today={today} />
        </span>
      </div>
      <p className="mt-1 flex flex-wrap gap-x-3 text-[0.9375rem] text-kulit-muda">
        {fresh && <strong className="rounded-full bg-lemon px-2.5 font-semibold text-kulit">Baru</strong>}
        <span className="font-semibold text-kulit">{serviceLabel(o.serviceType)}</span>
        {o.source === "KASIR" && <span>Dibuat kasir</span>}
        {o.viaWhatsapp && <span>Dipesan lewat WhatsApp</span>}
      </p>

      <div className="mt-3">
        <BottleRow bottles={expandBottles(o.items)} filled={!waiting} />
      </div>
      <p className="mt-2 font-semibold tabular-nums">{sizeSummary(o.items)}</p>

      {o.deliveryAddress && (
        <p className="mt-2 [overflow-wrap:anywhere]">
          <span className="font-semibold">Antar ke</span> {o.deliveryAddress}
        </p>
      )}
      {o.note && (
        <p className="kabar kabar-ingat mt-2 !px-3.5 !py-2 [overflow-wrap:anywhere]">
          <span className="font-normal">Catatan:</span> {o.note}
        </p>
      )}
      {o.customerPhone && (
        <a href={`https://wa.me/${o.customerPhone}`} target="_blank" rel="noopener noreferrer" className="tautan mt-1 inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap">
          <WhatsappIcon className="h-5 w-5" /> {formatWaNumber(o.customerPhone)}
        </a>
      )}

      <div className="mt-auto flex items-baseline justify-between pt-2">
        <span className="text-2xl font-semibold tabular-nums tracking-tight">{formatRupiah(o.total)}</span>
        <span className="font-semibold">{o.paymentMethod === "CASH" ? "Cash" : "QRIS"}</span>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {waiting ? (
          <button type="button" disabled={busy} onClick={onPay} className="tombol tombol-jeruk flex-1">
            Lunas
          </button>
        ) : (
          <button type="button" disabled={busy} onClick={onFinish} className={`tombol flex-1 ${o.customerPhone ? "tombol-wa" : "tombol-jeruk"}`}>
            {o.customerPhone ? (
              <>
                <WhatsappIcon className="h-5 w-5" /> Selesai & kabari WA
              </>
            ) : (
              "Selesai"
            )}
          </button>
        )}
        <button type="button" onClick={onPrint} className="tombol tombol-garis !px-4">
          <PrintIcon /> Cetak
        </button>
        {waiting && (
          <button type="button" disabled={busy} onClick={onCancel} className="tombol tombol-bahaya !px-3.5">
            Batal
          </button>
        )}
      </div>
    </li>
  );
}

/** Pesanan yang sudah selesai atau batal: cukup satu baris. */
function DoneRow({ order: o, today, onPrint }: { order: AdminOrder; today: string; onPrint: () => void }) {
  const cancelled = o.status === "BATAL";
  return (
    <li className="flex items-center gap-3 py-3">
      <span className={`tiket-nomor !text-xl ${cancelled ? "text-kulit-muda line-through" : ""}`}>{o.number}</span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{o.customerName}</p>
        <p className="text-[0.9375rem] leading-snug text-kulit-muda">
          {sizeSummary(o.items)}, {serviceLabel(o.serviceType).toLowerCase()}, <OrderTime order={o} today={today} />
        </p>
        {cancelled && <p className="text-[0.9375rem] font-semibold text-sambal">Dibatalkan</p>}
      </div>
      <div className="text-right">
        <p className={`font-semibold tabular-nums ${cancelled ? "text-kulit-muda line-through" : ""}`}>{formatRupiah(o.total)}</p>
        <p className="text-[0.9375rem] text-kulit-muda">{o.paymentMethod === "CASH" ? "Cash" : "QRIS"}</p>
      </div>
      {!cancelled && (
        <button type="button" onClick={onPrint} aria-label={`Cetak struk ${o.number}`} className="tombol tombol-garis tombol-kecil h-11 w-11 !p-0">
          <PrintIcon />
        </button>
      )}
    </li>
  );
}
