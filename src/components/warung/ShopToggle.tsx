"use client";

import { useState, useTransition } from "react";
import { setShopOpenAction } from "@/app/toko/(panel)/actions";

export type ScheduleInfo = {
  openTime: string;
  closeTime: string;
  manualOverride: boolean;
  /** Contoh: "pukul 21:00" atau "besok pukul 08:00". */
  nextChangeText: string | null;
};

/** Saklar buka/tutup toko untuk pesanan pembeli. Bila jadwal aktif, tombol menimpa jadwal sampai perubahan berikutnya. */
export function ShopToggle({ initialOpen, schedule }: { initialOpen: boolean; schedule: ScheduleInfo | null }) {
  const [open, setOpen] = useState(initialOpen);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function toggle() {
    const next = !open;
    const until = schedule ? " sampai jadwal berikutnya" : " sampai toko dibuka lagi";
    if (!next && !confirm(`Tutup toko? Pembeli tidak bisa memesan${until}.`)) return;
    setError(null);
    startTransition(async () => {
      const res = await setShopOpenAction(next);
      if (res.error) setError(res.error);
      else setOpen(res.isOpen ?? next);
    });
  }

  return (
    <div className="saklar-toko flex flex-wrap items-center gap-x-3 gap-y-2">
      <div className="min-w-0 flex-1 basis-44">
        <p className="flex items-center gap-2 text-lg font-semibold">
          <span aria-hidden className={`h-3 w-3 rounded-full ${open ? "bg-hijau" : "bg-sambal"}`} />
          {open ? "Toko buka" : "Toko tutup"}
        </p>
        <p className="text-[0.9375rem] leading-snug text-kulit-muda">
          {!open && "Pembeli tidak bisa memesan. "}
          {schedule ? (
            <>
              {schedule.manualOverride && `${open ? "Dibuka" : "Ditutup"} manual. `}
              {schedule.nextChangeText ? `${open ? "Tutup" : "Buka"} otomatis ${schedule.nextChangeText}.` : `Jadwal ${schedule.openTime}–${schedule.closeTime} WITA.`}
            </>
          ) : (
            open && "Pembeli bisa memesan lewat QR code."
          )}
        </p>
      </div>
      <button type="button" role="switch" aria-checked={open} disabled={pending} aria-busy={pending} onClick={toggle} className={`tombol tombol-kecil ${open ? "tombol-garis" : "tombol-jeruk"}`}>
        {pending ? "Menyimpan…" : open ? "Tutup toko" : "Buka toko"}
      </button>
      {error && (
        <p role="alert" className="basis-full font-semibold text-sambal">
          {error}
        </p>
      )}
    </div>
  );
}
