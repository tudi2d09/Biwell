import Link from "next/link";
import { Suspense } from "react";
import { requestDb } from "@/server/request-db";
import { getSettings } from "@/server/settings";
import { imageUrl } from "@/server/images";
import { BrandLogo } from "./BrandLogo";

const wordmark = (
  // eslint-disable-next-line @next/next/no-img-element
  <img src="/ui/logo.webp" alt="Biwell Shot" width={601} height={168} className="h-11 w-auto" />
);

/** Logo unggahan dari Pengaturan (dengan nama toko) menggantikan logo bawaan. */
async function ShopBrand() {
  const s = await getSettings(await requestDb());
  const logo = imageUrl(s.logoImageId);
  if (!logo) return wordmark;
  return (
    <>
      <BrandLogo src={logo} className="h-11 w-11 ring-1 ring-kulit/15" />
      <span>{s.shopName}</span>
    </>
  );
}

/** Kepala halaman pembeli. */
export function ShopHeader() {
  return (
    <header className="relative z-10 pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex h-18 max-w-xl items-center px-5 lg:max-w-6xl lg:px-10">
        <Link href="/" className="flex min-h-11 items-center gap-3 rounded-lg text-lg font-semibold tracking-tight">
          <Suspense fallback={wordmark}>
            <ShopBrand />
          </Suspense>
        </Link>
      </div>
    </header>
  );
}
