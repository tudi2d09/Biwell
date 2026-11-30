import Link from "next/link";
import { Suspense } from "react";
import { requestDb } from "@/server/request-db";
import { getSettings } from "@/server/settings";
import { imageUrl } from "@/server/images";

async function ShopName() {
  const s = await getSettings(await requestDb());
  const logo = imageUrl(s.logoImageId);
  return (
    <>
      {logo && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logo} alt="" className="h-8 w-8 rounded-full object-cover bg-white" />
      )}
      <span>{s.shopName}</span>
    </>
  );
}

/** Kepala halaman pembeli: logo (bila ada) dan nama toko. */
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
