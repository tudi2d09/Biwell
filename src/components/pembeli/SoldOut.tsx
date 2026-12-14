"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import type { PublicProduct } from "@/server/product";
import { Bottle } from "../Bottle";
import { Notice } from "./Notice";

/** Stok habis, atau produk belum bisa dijual (harga belum diatur). Botol terisi pelan selama stok dicek ulang. */
export function SoldOut({ product }: { product: PublicProduct }) {
  const router = useRouter();
  const [checking, startTransition] = useTransition();
  const notForSale = product.price <= 0;
  return (
    <Notice
      picture={<Bottle level={0} loading={checking} className="h-[min(44dvh,380px)]" />}
      title={notForSale ? "Belum bisa dipesan." : "Botolnya habis."}
    >
      <p>
        {notForSale
          ? "Coba lagi nanti, ya."
          : `Stok ${product.name} hari ini sudah habis. Coba lagi nanti, ya.`}
      </p>
      <button type="button" aria-busy={checking} disabled={checking} onClick={() => startTransition(() => router.refresh())} className="tombol tombol-jeruk mt-6 text-lg">
        {checking ? "Mengecek stok…" : "Cek stok lagi"}
      </button>
    </Notice>
  );
}
