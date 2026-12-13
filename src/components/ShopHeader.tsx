import Link from "next/link";
import { Suspense } from "react";
import { requestDb } from "@/server/request-db";
import { getSettings } from "@/server/settings";
import { imageUrl } from "@/server/images";
import { BrandLogo } from "./BrandLogo";

async function ShopName() {
  const s = await getSettings(await requestDb());
  return (
    <>
      <BrandLogo src={imageUrl(s.logoImageId)} />
      <span>{s.shopName}</span>
    </>
  );
}

/** Kepala halaman pembeli: logo (unggahan atau bawaan) dan nama toko. */
export function ShopHeader() {
  return (
    <header className="bg-daun text-white">
      <div className="mx-auto max-w-xl px-4 h-14 flex items-center">
        <Link href="/" className="flex items-center gap-2 text-lg font-extrabold tracking-tight">
          <Suspense fallback={<span>Biwell Shot</span>}>
            <ShopName />
          </Suspense>
        </Link>
      </div>
    </header>
  );
}
