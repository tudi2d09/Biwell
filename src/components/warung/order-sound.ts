"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import {
  SOUND_STORAGE_KEY,
  normalizeSoundPrefs,
  type PresetSound,
  type SoundChoice,
  type SoundPrefs,
} from "@/lib/sound-prefs";

// ---------- Audio ----------

let ctx: AudioContext | null = null;

function audioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    ctx ??= new AudioContext();
    return ctx;
  } catch {
    return null;
  }
}

/** Browser hanya mengizinkan suara setelah layar disentuh; panggil dari handler ketukan. */
export function unlockAudio() {
  const c = audioContext();
  if (c && c.state === "suspended") void c.resume();
}

/** true bila suara sudah boleh diputar tanpa ketukan lagi. */
export function audioUnlocked(): boolean {
  return audioContext()?.state === "running";
}

type Note = { freq: number; start: number; dur: number; type?: OscillatorType; gain?: number };

const PRESET_NOTES: Record<PresetSound, Note[]> = {
  bel: [{ freq: 880, start: 0, dur: 0.5 }],
  dingdong: [
    { freq: 784, start: 0, dur: 0.6 },
    { freq: 523, start: 0.45, dur: 0.9 },
  ],
  kasir: [
    { freq: 1047, start: 0, dur: 0.18, type: "triangle" },
    { freq: 1319, start: 0.12, dur: 0.18, type: "triangle" },
    { freq: 1568, start: 0.24, dur: 0.5, type: "triangle" },
  ],
  lembut: [{ freq: 660, start: 0, dur: 1.4, gain: 0.5 }],
  alarm: Array.from({ length: 6 }, (_, i) => ({ freq: i % 2 ? 660 : 990, start: i * 0.22, dur: 0.2, type: "square" as const, gain: 0.6 })),
};

function playNotes(notes: Note[], volume: number) {
  const c = audioContext();
  if (!c) return;
  const t0 = c.currentTime + 0.02;
  for (const n of notes) {
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = n.type ?? "sine";
    osc.frequency.value = n.freq;
    const peak = Math.max(0.0002, volume * (n.gain ?? 1) * 0.5);
    gain.gain.setValueAtTime(0.0001, t0 + n.start);
    gain.gain.exponentialRampToValueAtTime(peak, t0 + n.start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + n.start + n.dur);
    osc.connect(gain).connect(c.destination);
    osc.start(t0 + n.start);
    osc.stop(t0 + n.start + n.dur + 0.05);
  }
}

/** Putar suara pilihan. Mengembalikan false bila browser masih memblokir suara. */
export async function playOrderSound(prefs: Pick<SoundPrefs, "sound" | "volume" | "customDataUrl">, sound: SoundChoice = prefs.sound) {
  if (prefs.volume <= 0) return true;
  if (sound === "sendiri" && prefs.customDataUrl) {
    try {
      const audio = new Audio(prefs.customDataUrl);
      audio.volume = prefs.volume;
      await audio.play();
      return true;
    } catch {
      return false;
    }
  }
  const c = audioContext();
  if (!c) return false;
  if (c.state === "suspended") {
    try {
      await c.resume();
    } catch {
      return false;
    }
  }
  if (c.state !== "running") return false;
  playNotes(PRESET_NOTES[(sound === "sendiri" ? "bel" : sound) as PresetSound], prefs.volume);
  return true;
}

// ---------- Pengaturan per perangkat ----------

const CHANGE_EVENT = "kasir:suara-berubah";

function readRaw(): string | null {
  try {
    return localStorage.getItem(SOUND_STORAGE_KEY);
  } catch {
    return null;
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

const noopSubscribe = () => () => {};

/** Pengaturan suara + fungsi simpan. Sinkron antar halaman/tab di perangkat yang sama. */
export function useSoundPrefs() {
  const raw = useSyncExternalStore(subscribe, readRaw, () => null);
  // false saat render di server/hidrasi awal, true setelah berjalan di browser.
  const loaded = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const prefs = useMemo(() => normalizeSoundPrefs(raw), [raw]);

  /** Simpan perubahan. Mengembalikan pesan error bila penyimpanan browser penuh/diblokir. */
  const save = useCallback((patch: Partial<SoundPrefs>): string | null => {
    const next = normalizeSoundPrefs(JSON.stringify({ ...normalizeSoundPrefs(readRaw()), ...patch }));
    try {
      localStorage.setItem(SOUND_STORAGE_KEY, JSON.stringify(next));
    } catch {
      return "Pengaturan suara tidak bisa disimpan di browser ini. Coba file suara yang lebih kecil.";
    }
    window.dispatchEvent(new Event(CHANGE_EVENT));
    return null;
  }, []);

  return { prefs, loaded, save };
}
