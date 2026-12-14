"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import type { PublicProduct } from "@/server/product";
import { Bottle } from "../Bottle";
import { Notice } from "./Notice";

/** Stok habis, atau produk belum bisa dijual (harga belum diatur). Botol terisi pelan selama stok dicek ulang. */
export function SoldOut({ products }: { products: PublicProduct[] }) {
  const router = useRouter();
  const [checking, startTransition] = useTransition();
  const notForSale = !products.some((p) => p.onSale);
  return (
    <Notice
      picture={<Bottle level={0} loading={checking} className="h-[min(44dvh,380px)]" />}
      title={notForSale ? "Belum bisa dipesan." : "Botolnya habis."}
    >
      <p>
        {notForSale
          ? "Coba lagi nanti, ya."
          : "Stok Biwell Ginger Shot hari ini sudah habis. Coba lagi nanti, ya."}
      </p>
      <button type="button" aria-busy={checking} disabled={checking} onClick={() => startTransition(() => router.refresh())} className="tombol tombol-jeruk mt-6 text-lg">
        {checking ? "Mengecek stok…" : "Cek stok lagi"}
      </button>
    </Notice>
  );
}
