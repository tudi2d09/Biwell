"use client";

import { useLayoutEffect, useRef, useState } from "react";
import type { AdminOrder } from "@/server/orders";
import { formatRupiah } from "@/lib/money";
import { CashInput, parseCash } from "./CashInput";

type Props = {
  order: AdminOrder;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: (cash: number | null) => void;
};

/** Lembar tandai lunas. Memakai <dialog> bawaan: fokus terkunci di dalamnya dan Esc menutupnya. */
export function PayDialog({ order, busy, error, onClose, onConfirm }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [cash, setCash] = useState("");
  const amount = parseCash(cash);
  const isCash = order.paymentMethod === "CASH";

  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    // Ditutup lewat close() supaya fokus kembali ke tombol yang membukanya.
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby="judul-bayar"
      className="lembar"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onConfirm(isCash && amount > 0 ? amount : null);
        }}
      >
        <h2 id="judul-bayar">
          Tandai lunas {order.number}, {order.customerName}
        </h2>
        <p className="mt-4 text-kulit-muda">{isCash ? "Bayar Cash" : "Bayar QRIS"}</p>
        <p className="font-tajam text-5xl font-bold tabular-nums tracking-tight">{formatRupiah(order.total)}</p>
        <div className="mt-5">
          {isCash ? (
            <CashInput total={order.total} value={cash} onChange={setCash} autoFocus />
          ) : (
            <p className="kabar kabar-ingat !font-normal">
              Pastikan dana QRIS sebesar <strong className="font-semibold">{formatRupiah(order.total)}</strong> sudah masuk di mutasi sebelum menandai lunas.
            </p>
          )}
        </div>
        {error && (
          <p role="alert" className="kabar kabar-salah mt-4">
            {error}
          </p>
        )}
        <div className="mt-6 flex gap-2.5">
          <button type="button" disabled={busy} onClick={onClose} className="tombol tombol-garis">
            Kembali
          </button>
          <button type="submit" disabled={busy || (isCash && amount > 0 && amount < order.total)} aria-busy={busy} className="tombol tombol-jeruk flex-1 text-lg">
            {busy ? "Menyimpan…" : "Lunas"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
