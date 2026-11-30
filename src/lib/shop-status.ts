import { addDays, TIME_ZONE, wibDate } from "./dates";

export const CLOSED_MESSAGE_SAME_DAY = "Maaf kak, tolong pesan saat kami buka besok ya";
export const CLOSED_MESSAGE_NEXT_DAY = "Maaf kak, kami sebentar lagi siap";

/**
 * Pesan untuk pembeli saat toko ditutup manual (tanpa jadwal).
 * Hari yang sama dengan saat ditutup → "buka besok"; sudah berganti hari (WITA) → "sebentar lagi siap".
 */
export function closedMessage(closedAt: Date | null, now: Date): string {
  if (closedAt && wibDate(closedAt) === wibDate(now)) return CLOSED_MESSAGE_SAME_DAY;
  return CLOSED_MESSAGE_NEXT_DAY;
}

export type ShopStatusInput = {
  /** Status dari tombol buka/tutup manual. */
  isOpen: boolean;
  closedAt: Date | null;
  /** Jadwal otomatis (WITA, setiap hari). */
  scheduleEnabled: boolean;
  openTime: string;
  closeTime: string;
  /** Tombol manual menimpa jadwal sampai waktu ini. */
  overrideUntil: Date | null;
};

export type ShopStatus = {
  isOpen: boolean;
  /** Pesan untuk pembeli bila tutup. */
  message: string | null;
  /** Waktu status berubah berikutnya menurut jadwal (null bila tanpa jadwal). */
  nextChange: Date | null;
  /** true bila status sedang ditentukan tombol manual, bukan jadwal. */
  manualOverride: boolean;
};

/** Format jam 24 jam HH:MM. */
export function isValidTime(t: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
}

function minutes(t: string): number {
  return Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
}

/** Jam HH:MM pada tanggal WITA tertentu → Date. */
function atWib(date: string, time: string): Date {
  return new Date(`${date}T${time}:00+08:00`);
}

function wibMinutesOfDay(d: Date): number {
  const t = new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit", hour12: false }).format(d);
  return minutes(t.replace(/^24/, "00"));
}

/** Buka menurut jadwal saja? Mendukung jadwal melewati tengah malam. */
function scheduledOpen(s: ShopStatusInput, now: Date): boolean {
  const m = wibMinutesOfDay(now);
  const o = minutes(s.openTime);
  const c = minutes(s.closeTime);
  return o < c ? m >= o && m < c : m >= o || m < c;
}

/** Semua waktu buka/tutup terjadwal di sekitar `t` (kemarin sampai lusa). */
function scheduleInstants(s: ShopStatusInput, t: Date): { opens: Date[]; closes: Date[] } {
  const today = wibDate(t);
  const days = [-1, 0, 1, 2].map((n) => addDays(today, n));
  return {
    opens: days.map((d) => atWib(d, s.openTime)),
    closes: days.map((d) => atWib(d, s.closeTime)),
  };
}

function firstAfter(dates: Date[], t: Date, inclusive: boolean): Date | null {
  const ok = dates.filter((d) => (inclusive ? d.getTime() >= t.getTime() : d.getTime() > t.getTime()));
  ok.sort((a, b) => a.getTime() - b.getTime());
  return ok[0] ?? null;
}

/** Perubahan jadwal (buka atau tutup) berikutnya setelah `after`. */
export function nextScheduleChange(s: ShopStatusInput, after: Date): Date | null {
  const { opens, closes } = scheduleInstants(s, after);
  return firstAfter([...opens, ...closes], after, false);
}

/** Status toko yang berlaku sekarang: jadwal otomatis, tombol manual, atau penimpaan manual atas jadwal. */
export function shopStatus(s: ShopStatusInput, now: Date): ShopStatus {
  if (!s.scheduleEnabled) {
    return { isOpen: s.isOpen, message: s.isOpen ? null : closedMessage(s.closedAt, now), nextChange: null, manualOverride: false };
  }
  const overrideActive = !!s.overrideUntil && s.overrideUntil.getTime() > now.getTime();
  const isOpen = overrideActive ? s.isOpen : scheduledOpen(s, now);
  if (isOpen) {
    const nextClose = firstAfter(scheduleInstants(s, now).closes, now, false);
    return { isOpen, message: null, nextChange: nextClose, manualOverride: overrideActive };
  }
  const from = overrideActive ? s.overrideUntil! : now;
  const nextOpen = firstAfter(scheduleInstants(s, from).opens, from, true);
  const message = nextOpen && wibDate(nextOpen) === wibDate(now) ? CLOSED_MESSAGE_NEXT_DAY : CLOSED_MESSAGE_SAME_DAY;
  return { isOpen, message, nextChange: nextOpen, manualOverride: overrideActive };
}
