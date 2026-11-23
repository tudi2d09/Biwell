"use client";

import { useState, useTransition } from "react";
import { setShopOpenAction } from "@/app/warung/(panel)/actions";

/** Saklar buka/tutup warung untuk pesanan pembeli. */
export function ShopToggle({ initialOpen }: { initialOpen: boolean }) {
  const [open, setOpen] = useState(initialOpen);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function toggle() {
    const next = !open;
    if (!next && !confirm("Tutup warung? Pembeli tidak bisa memesan sampai warung dibuka lagi.")) return;
    setError(null);
    startTransition(async () => {
      const res = await setShopOpenAction(next);
      if (res.error) setError(res.error);
      else setOpen(res.isOpen ?? next);
    });
  }

  return (
    <div className={`flex flex-wrap items-center gap-3 rounded-2xl border-2 px-4 py-3 ${open ? "border-daun bg-daun-muda" : "border-sambal bg-sambal-muda"}`}>
      <span className={`h-3 w-3 rounded-full ${open ? "bg-daun" : "bg-sambal"}`} aria-hidden />
      <span className="flex-1 min-w-0">
        <span className="block font-extrabold">{open ? "Warung BUKA" : "Warung TUTUP"}</span>
        <span className="block text-sm text-abu">{open ? "Pembeli bisa memesan lewat QR code." : "Pembeli melihat pesan tutup dan tidak bisa memesan."}</span>
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={open}
        disabled={pending}
        onClick={toggle}
        className={`rounded-xl px-4 py-2.5 font-bold text-white disabled:opacity-60 ${open ? "bg-sambal" : "bg-daun"}`}
      >
        {pending ? "Menyimpan…" : open ? "Tutup warung" : "Buka warung"}
      </button>
      {error && (
        <p role="alert" className="basis-full font-semibold text-sambal">
          {error}
        </p>
      )}
    </div>
  );
}
