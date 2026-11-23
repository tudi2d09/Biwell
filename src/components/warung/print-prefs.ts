"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * "Cetak otomatis saat pesanan masuk" — disimpan per perangkat, agar hanya HP/tablet
 * yang tersambung ke printer yang mencetak.
 * Mati: struk dicetak saat pesanan ditandai Lunas (bila cetak otomatis Lunas aktif di Pengaturan).
 * Nyala: struk dicetak begitu pesanan masuk, dan tidak dicetak lagi saat Lunas.
 */
const KEY = "kasir:cetak-saat-masuk";
const EVENT = "kasir:cetak-berubah";

function read(): boolean {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(EVENT, onChange);
  };
}

export function usePrintOnArrival(): [boolean, (on: boolean) => void] {
  const on = useSyncExternalStore(subscribe, read, () => false);
  const set = useCallback((value: boolean) => {
    try {
      localStorage.setItem(KEY, value ? "1" : "0");
    } catch {
      /* penyimpanan browser tidak tersedia */
    }
    window.dispatchEvent(new Event(EVENT));
  }, []);
  return [on, set];
}
