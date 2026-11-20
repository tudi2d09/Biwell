"use client";

import { useEffect } from "react";

/** Mendaftarkan service worker (hanya di produksi agar tidak mengganggu hot reload saat dev). */
export function PwaRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {
      /* tanpa service worker aplikasi tetap jalan, hanya tanpa halaman offline */
    });
  }, []);
  return null;
}
