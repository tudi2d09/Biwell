import Link from "next/link";
import { Suspense } from "react";
import { requestDb } from "@/server/request-db";
import { getSettings } from "@/server/settings";
import { imageUrl } from "@/server/images";
import { BrandLogo } from "./BrandLogo";

function Brand({ logo, name }: { logo?: string | null; name: string }) {
  return (
    <>
      <BrandLogo src={logo} className="h-11 w-11 ring-1 ring-kulit/15" />
      <span>{name}</span>
    </>
  );
}

/** Logo unggahan dari Pengaturan menggantikan logo bawaan. */
async function ShopBrand() {
  const s = await getSettings(await requestDb());
  return <Brand logo={imageUrl(s.logoImageId)} name={s.shopName} />;
}

/** Kepala halaman pembeli. */
export function ShopHeader() {
  return (
    <header className="relative z-10 pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex h-18 max-w-xl items-center px-5 lg:max-w-6xl lg:px-10">
        <Link href="/" className="flex min-h-11 items-center gap-3 rounded-lg text-lg font-semibold tracking-tight">
          <Suspense fallback={<Brand name="Biwell Shot" />}>
            <ShopBrand />
          </Suspense>
        </Link>
      </div>
    </header>
  );
}
