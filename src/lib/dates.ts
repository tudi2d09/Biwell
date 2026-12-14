/** Biwell Shot di Bali: WITA (UTC+8). Nama fungsi "wib…" dipertahankan dari kode asal. */
export const TIME_ZONE = "Asia/Makassar";

const dateFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Tanggal WITA dalam format YYYY-MM-DD. */
export function wibDate(d: Date): string {
  return dateFormat.format(d);
}

/** Tambah/kurangi hari dari tanggal YYYY-MM-DD. */
export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

const dateTimeFormat = new Intl.DateTimeFormat("id-ID", {
  timeZone: TIME_ZONE,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

/** Contoh: "17/11/2026 12:05" (WITA). */
export function formatWibDateTime(d: Date): string {
  const parts = Object.fromEntries(dateTimeFormat.formatToParts(d).map((p) => [p.type, p.value]));
  return `${parts.day}/${parts.month}/${parts.year} ${parts.hour}:${parts.minute}`;
}

/** Contoh: "12:05" (WITA). */
export function formatWibTime(d: Date): string {
  return formatWibDateTime(d).slice(11);
}

/** "pukul 21:00" (hari ini), "besok pukul 08:00", atau "27/11/2026 08:00". */
export function describeWhen(when: Date, now: Date): string {
  const time = formatWibTime(when);
  const day = wibDate(when);
  if (day === wibDate(now)) return `pukul ${time}`;
  if (day === addDays(wibDate(now), 1)) return `besok pukul ${time}`;
  return formatWibDateTime(when);
}

const dayFormats = {
  /** "14 Des" */
  pendek: new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "UTC" }),
  /** "14 Desember 2026" */
  panjang: new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }),
  /** "Senin, 14 Desember" */
  hari: new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }),
};

/** Tanggal YYYY-MM-DD sebagai teks: "14 Des", "14 Desember 2026", atau "Senin, 14 Desember". */
export function formatDay(date: string, style: keyof typeof dayFormats = "panjang"): string {
  return dayFormats[style].format(new Date(`${date}T00:00:00Z`));
}
