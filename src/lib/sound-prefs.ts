/** Pengaturan suara notifikasi pesanan masuk. Disimpan per perangkat (localStorage). */

export const SOUND_PRESETS = [
  { id: "bel", label: "Bel", hint: "Satu bunyi pendek" },
  { id: "dingdong", label: "Ding-dong", hint: "Dua nada seperti bel pintu" },
  { id: "kasir", label: "Kasir", hint: "Tiga nada naik, ceria" },
  { id: "lembut", label: "Lembut", hint: "Denting pelan" },
  { id: "alarm", label: "Alarm keras", hint: "Untuk warung yang ramai dan bising" },
] as const;

export type PresetSound = (typeof SOUND_PRESETS)[number]["id"];
export type SoundChoice = PresetSound | "sendiri";

export type SoundPrefs = {
  enabled: boolean;
  sound: SoundChoice;
  /** 0 sampai 1 */
  volume: number;
  /** Nama file suara sendiri (untuk ditampilkan). */
  customName: string | null;
  /** Suara sendiri sebagai data URL audio. */
  customDataUrl: string | null;
};

export const DEFAULT_SOUND_PREFS: SoundPrefs = {
  enabled: false,
  sound: "bel",
  volume: 0.8,
  customName: null,
  customDataUrl: null,
};

export const SOUND_STORAGE_KEY = "kasir:suara-notifikasi";
/** Batas ukuran file suara sendiri (disimpan di browser). */
export const MAX_CUSTOM_SOUND_BYTES = 500_000;

const PRESET_IDS = new Set<string>(SOUND_PRESETS.map((p) => p.id));

/** Baca pengaturan dari teks tersimpan; data rusak/tidak valid diganti nilai bawaan. */
export function normalizeSoundPrefs(raw: string | null): SoundPrefs {
  let data: unknown;
  try {
    data = raw ? JSON.parse(raw) : null;
  } catch {
    data = null;
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) return { ...DEFAULT_SOUND_PREFS };
  const d = data as Record<string, unknown>;

  const customDataUrl =
    typeof d.customDataUrl === "string" && /^data:audio\/[a-z0-9.+-]+;base64,/i.test(d.customDataUrl) ? d.customDataUrl : null;
  const customName = customDataUrl && typeof d.customName === "string" ? d.customName.slice(0, 80) : null;

  let sound: SoundChoice = DEFAULT_SOUND_PREFS.sound;
  if (typeof d.sound === "string" && PRESET_IDS.has(d.sound)) sound = d.sound as PresetSound;
  else if (d.sound === "sendiri" && customDataUrl) sound = "sendiri";

  const volume =
    typeof d.volume === "number" && Number.isFinite(d.volume) ? Math.min(1, Math.max(0, d.volume)) : DEFAULT_SOUND_PREFS.volume;

  return { enabled: d.enabled === true, sound, volume, customName, customDataUrl };
}
