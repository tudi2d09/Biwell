import { describe, expect, it } from "vitest";
import { DEFAULT_SOUND_PREFS, SOUND_PRESETS, normalizeSoundPrefs } from "./sound-prefs";

describe("normalizeSoundPrefs", () => {
  it("data kosong atau rusak memakai pengaturan bawaan", () => {
    expect(normalizeSoundPrefs(null)).toEqual(DEFAULT_SOUND_PREFS);
    expect(normalizeSoundPrefs("bukan json")).toEqual(DEFAULT_SOUND_PREFS);
    expect(normalizeSoundPrefs("[1,2]")).toEqual(DEFAULT_SOUND_PREFS);
  });

  it("bawaan: suara mati, bel, volume 80%", () => {
    expect(DEFAULT_SOUND_PREFS).toEqual({ enabled: false, sound: "bel", volume: 0.8, customName: null, customDataUrl: null });
  });

  it("membaca pengaturan yang valid", () => {
    const raw = JSON.stringify({ enabled: true, sound: "alarm", volume: 0.5, customName: null, customDataUrl: null });
    expect(normalizeSoundPrefs(raw)).toMatchObject({ enabled: true, sound: "alarm", volume: 0.5 });
  });

  it("suara tidak dikenal kembali ke bel", () => {
    expect(normalizeSoundPrefs(JSON.stringify({ sound: "terompet" })).sound).toBe("bel");
  });

  it("volume dibatasi 0 sampai 1", () => {
    expect(normalizeSoundPrefs(JSON.stringify({ volume: 5 })).volume).toBe(1);
    expect(normalizeSoundPrefs(JSON.stringify({ volume: -1 })).volume).toBe(0);
    expect(normalizeSoundPrefs(JSON.stringify({ volume: "keras" })).volume).toBe(0.8);
  });

  it("suara sendiri tanpa file kembali ke bel", () => {
    expect(normalizeSoundPrefs(JSON.stringify({ sound: "sendiri", customDataUrl: null })).sound).toBe("bel");
  });

  it("suara sendiri hanya menerima data URL audio", () => {
    const ok = normalizeSoundPrefs(JSON.stringify({ sound: "sendiri", customDataUrl: "data:audio/mpeg;base64,AAAA", customName: "bel.mp3" }));
    expect(ok).toMatchObject({ sound: "sendiri", customName: "bel.mp3" });
    const bad = normalizeSoundPrefs(JSON.stringify({ sound: "sendiri", customDataUrl: "javascript:alert(1)" }));
    expect(bad.sound).toBe("bel");
    expect(bad.customDataUrl).toBeNull();
  });

  it("daftar suara bawaan berisi 5 pilihan dengan label", () => {
    expect(SOUND_PRESETS.map((p) => p.id)).toEqual(["bel", "dingdong", "kasir", "lembut", "alarm"]);
    for (const p of SOUND_PRESETS) expect(p.label.length).toBeGreaterThan(0);
  });
});
