import type { CSSProperties } from "react";
import { bottleImage } from "@/lib/sizes";

/**
 * Botol Biwell Shot dengan isi setinggi `level` (0 kosong, 1 penuh).
 * Dua gambar ditumpuk: botol kosong, dan botol penuh yang dipotong setinggi cairan,
 * jadi tulisan label berganti cokelat ke putih tepat di permukaan cairan.
 */
export function Bottle({ level, sizeMl, loading = false, className = "" }: { level: number; sizeMl?: number | null; loading?: boolean; className?: string }) {
  return (
    <span
      aria-hidden
      data-penuh={level >= 1 || undefined}
      className={`botol ${loading ? "botol-memuat" : ""} ${className}`}
      style={{ "--isi": level } as CSSProperties}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={bottleImage(sizeMl, false)} alt="" width={373} height={820} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={bottleImage(sizeMl, true)} alt="" width={373} height={820} className="botol-cairan" />
    </span>
  );
}
