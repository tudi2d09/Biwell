import type { CSSProperties } from "react";
import { MAX_ON_SHELF, shelfLayout } from "@/lib/shelf";

/** Rak berisi botol sebanyak yang dipesan. Semua botol selalu ada di DOM supaya masuk dan keluarnya halus. */
export function BottleShelf({ quantity }: { quantity: number }) {
  const { slots, width } = shelfLayout(quantity);
  const last = slots[slots.length - 1];
  const rest = quantity - MAX_ON_SHELF;
  return (
    <div aria-hidden className="rak" style={{ "--lebar": width } as CSSProperties}>
      <span className="rak-cahaya" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/ui/jeruk.webp" alt="" width={387} height={420} className="rak-buah rak-jeruk" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/ui/lemon.webp" alt="" width={385} height={420} className="rak-buah rak-lemon" />
      <span className="rak-papan" />
      {Array.from({ length: MAX_ON_SHELF }, (_, i) => {
        const slot = slots[i] ?? last;
        return (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={i}
            src="/ui/botol-isi.webp"
            alt=""
            width={373}
            height={820}
            data-luar={i >= slots.length || undefined}
            className="rak-botol"
            style={{ "--x": slot.x, "--y": slot.y, "--s": slot.scale, zIndex: 4 - slot.row } as CSSProperties}
          />
        );
      })}
      {rest > 0 && <span className="kaca absolute right-0 top-0 z-10 rounded-full px-4 py-1.5 text-base font-semibold">dan {rest} botol lagi</span>}
    </div>
  );
}
