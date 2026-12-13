import type { CSSProperties } from "react";

/**
 * Botol Biwell Shot dengan isi setinggi `level` (0 kosong, 1 penuh).
 * Dua gambar ditumpuk: botol kosong, dan botol penuh yang dipotong setinggi cairan,
 * jadi tulisan label berganti cokelat ke putih tepat di permukaan cairan.
 */
export function Bottle({ level, loading = false, className = "" }: { level: number; loading?: boolean; className?: string }) {
  return (
    <span
      aria-hidden
      data-penuh={level >= 1 || undefined}
      className={`botol ${loading ? "botol-memuat" : ""} ${className}`}
      style={{ "--isi": level } as CSSProperties}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/ui/botol-kosong.webp" alt="" width={373} height={820} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/ui/botol-isi.webp" alt="" width={373} height={820} className="botol-cairan" />
    </span>
  );
}
