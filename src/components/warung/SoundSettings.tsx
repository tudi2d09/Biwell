"use client";

import { useState } from "react";
import { MAX_CUSTOM_SOUND_BYTES, SOUND_PRESETS, type SoundChoice } from "@/lib/sound-prefs";
import { playOrderSound, unlockAudio, useSoundPrefs } from "./order-sound";

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

/** Pengaturan suara notifikasi pesanan masuk (tersimpan di perangkat ini). */
export function SoundSettings() {
  const { prefs, loaded, save } = useSoundPrefs();
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  function apply(patch: Parameters<typeof save>[0], ok?: string) {
    const error = save(patch);
    setMessage(error ? { tone: "error", text: error } : ok ? { tone: "ok", text: ok } : null);
  }

  async function test(sound: SoundChoice) {
    unlockAudio();
    const ok = await playOrderSound(prefs, sound);
    if (!ok) setMessage({ tone: "error", text: "Suara tidak bisa diputar. Periksa volume HP dan mode senyap." });
  }

  const options: Array<{ id: SoundChoice; label: string; hint: string }> = [
    ...SOUND_PRESETS,
    ...(prefs.customDataUrl ? [{ id: "sendiri" as const, label: "Suara sendiri", hint: prefs.customName ?? "File yang diunggah" }] : []),
  ];

  if (!loaded) return <p className="text-kulit-muda">Memuat pengaturan suara…</p>;

  return (
    <div className="grid gap-5">
      <p className="text-kulit-muda">Berbunyi saat pesanan baru masuk di halaman Pesanan. Pengaturan ini berlaku untuk HP/tablet ini saja.</p>

      <label className="baris-saklar">
        Bunyikan suara saat ada pesanan baru
        <input
          type="checkbox"
          role="switch"
          checked={prefs.enabled}
          onChange={(e) => {
            if (e.target.checked) unlockAudio();
            apply({ enabled: e.target.checked }, e.target.checked ? "Suara pesanan baru dinyalakan" : "Suara pesanan baru dimatikan");
          }}
          className="saklar"
        />
      </label>

      <fieldset>
        <legend className="mb-2 font-semibold">Pilih suara</legend>
        {options.map((o) => (
          <div
            key={o.id}
            className="flex items-center gap-3 rounded-2xl px-3 py-1.5 transition-colors duration-200 has-checked:bg-lemon"
          >
            <label className="flex min-h-12 flex-1 cursor-pointer items-center gap-3">
              <input
                type="radio"
                name="suara"
                checked={prefs.sound === o.id}
                onChange={() => {
                  apply({ sound: o.id }, `Suara diganti ke ${o.label}`);
                  void test(o.id);
                }}
                className="h-5 w-5 accent-kulit"
              />
              <span>
                <span className="block font-semibold">{o.label}</span>
                <span className="block text-[0.9375rem] leading-snug text-kulit-muda">{o.hint}</span>
              </span>
            </label>
            <button type="button" onClick={() => void test(o.id)} aria-label={`Coba suara ${o.label}`} className="tombol tombol-garis tombol-kecil bg-white">
              Coba
            </button>
          </div>
        ))}
      </fieldset>

      <label className="grid gap-1.5">
        <span className="font-semibold">Volume {Math.round(prefs.volume * 100)}%</span>
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          value={Math.round(prefs.volume * 100)}
          onChange={(e) => apply({ volume: Number(e.target.value) / 100 })}
          onPointerUp={() => void test(prefs.sound)}
          onKeyUp={() => void test(prefs.sound)}
          className="h-11 accent-jeruk-tua"
        />
        <span className="text-[0.9375rem] text-kulit-muda">Volume HP juga harus menyala dan tidak dalam mode senyap.</span>
      </label>

      <div className="grid gap-2">
        <span className="font-semibold">Pakai suara sendiri</span>
        <input
          type="file"
          accept="audio/*"
          aria-label="Pilih file suara"
          onChange={async (e) => {
            const el = e.currentTarget;
            const file = el.files?.[0];
            el.value = "";
            if (!file) return;
            if (!file.type.startsWith("audio/")) return setMessage({ tone: "error", text: "Pilih file suara (MP3, WAV, atau OGG)." });
            if (file.size > MAX_CUSTOM_SOUND_BYTES) {
              return setMessage({ tone: "error", text: "File suara maksimal 500 KB. Pakai potongan suara yang pendek (1–3 detik)." });
            }
            try {
              const dataUrl = await readAsDataUrl(file);
              apply({ sound: "sendiri", customDataUrl: dataUrl, customName: file.name }, `Suara "${file.name}" dipakai`);
              unlockAudio();
              const ok = await playOrderSound({ ...prefs, customDataUrl: dataUrl }, "sendiri");
              if (!ok) setMessage({ tone: "error", text: "File ini tidak bisa diputar di browser ini. Coba file MP3." });
            } catch {
              setMessage({ tone: "error", text: "File suara tidak bisa dibaca. Coba file lain." });
            }
          }}
          className="isian-berkas"
        />
        <span className="text-[0.9375rem] text-kulit-muda">MP3, WAV, atau OGG, maksimal 500 KB. Suara pendek 1–3 detik paling pas.</span>
        {prefs.customDataUrl && (
          <button
            type="button"
            onClick={() => apply({ customDataUrl: null, customName: null, sound: prefs.sound === "sendiri" ? "bel" : prefs.sound }, "Suara sendiri dihapus")}
            className="tombol tombol-bahaya tombol-kecil -ml-4 justify-self-start"
          >
            Hapus suara sendiri
          </button>
        )}
      </div>

      {message && (
        <p role={message.tone === "error" ? "alert" : "status"} className={`kabar ${message.tone === "error" ? "kabar-salah" : "kabar-ok"}`}>
          {message.text}
        </p>
      )}
    </div>
  );
}
