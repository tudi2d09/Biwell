"use client";

import { useState } from "react";
import { formatDay } from "@/lib/dates";
import { formatRupiah } from "@/lib/money";

type Day = { date: string; bottles: number; revenue: number };

/** Angka bulat untuk ujung atas sumbu, genap supaya garis tengahnya juga bulat. */
function niceMax(n: number): number {
  const step = [2, 4, 10, 20, 40, 50, 100, 200, 500, 1000].find((s) => n <= s * 5) ?? 2000;
  return Math.max(2, Math.ceil(n / step) * step);
}

/**
 * Botol terjual per hari. Sentuh, arahkan kursor, atau pakai panah kiri/kanan untuk membaca satu hari.
 * Seluruh bidang grafik bisa disentuh, jadi tidak perlu tepat mengenai batang yang tipis.
 */
export function DayChart({ days }: { days: Day[] }) {
  const best = days.reduce((top, d, i) => (d.bottles > days[top].bottles ? i : top), 0);
  const [picked, setPicked] = useState<number | null>(null);
  const day = days[picked ?? best];
  const max = niceMax(days[best].bottles);

  function pick(e: React.PointerEvent<HTMLDivElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    const i = Math.floor(((e.clientX - box.left) / box.width) * days.length);
    setPicked(Math.min(days.length - 1, Math.max(0, i)));
  }

  return (
    <div>
      <p aria-live="polite" className="mb-5">
        <strong className="text-xl font-semibold tabular-nums">{day.bottles} botol</strong>{" "}
        <span className="text-kulit-muda">
          {formatDay(day.date, "hari")}
          {picked === null ? ", hari terlaris" : `, ${formatRupiah(day.revenue)}`}
        </span>
      </p>
      <div className="pl-8">
        <div
          role="group"
          tabIndex={0}
          aria-label="Grafik botol terjual per hari. Pakai panah kiri dan kanan untuk membaca tiap hari. Tabel lengkap ada di bawah."
          className="grafik"
          onPointerMove={pick}
          onPointerDown={pick}
          onPointerLeave={(e) => e.pointerType === "mouse" && setPicked(null)}
          onBlur={() => setPicked(null)}
          onKeyDown={(e) => {
            const step = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
            if (!step) return;
            e.preventDefault();
            setPicked((p) => Math.min(days.length - 1, Math.max(0, (p ?? best) + step)));
          }}
        >
          {[max, max / 2, 0].map((v) => (
            <div key={v} aria-hidden className="grafik-garis" style={{ bottom: `${(v / max) * 100}%` }}>
              <span>{v}</span>
            </div>
          ))}
          <div aria-hidden className="grafik-batang">
            {days.map((d, i) => (
              <span key={d.date} data-pilih={i === picked || undefined}>
                <i style={{ height: `${(d.bottles / max) * 100}%` }} />
              </span>
            ))}
          </div>
        </div>
        <div aria-hidden className="mt-1.5 flex justify-between text-[0.8125rem] text-kulit-muda">
          <span>{formatDay(days[0].date, "pendek")}</span>
          <span>{formatDay(days[Math.floor(days.length / 2)].date, "pendek")}</span>
          <span>{formatDay(days[days.length - 1].date, "pendek")}</span>
        </div>
      </div>
    </div>
  );
}
