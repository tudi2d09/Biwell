import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { currentAdmin } from "@/server/auth";
import { requestDb } from "@/server/request-db";
import { listLowStock } from "@/server/ingredients";
import { getShopStatus } from "@/server/settings";
import { listProducts } from "@/server/product";
import { sizeLabel } from "@/lib/sizes";
import { formatQuantity } from "@/lib/money";
import { BrandLogo } from "@/components/BrandLogo";
import { WarningIcon } from "@/components/icons";
import { InstallButton } from "@/components/warung/InstallButton";
import { ShopNav } from "@/components/warung/ShopNav";
import Loading from "./loading";

async function Guard({ children }: { children: React.ReactNode }) {
  const admin = await currentAdmin();
  if (!admin) redirect("/toko/login");
  const db = await requestDb();
  const [low, status, products] = await Promise.all([listLowStock(db), getShopStatus(db, new Date()), listProducts(db)]);
  const lowBottles = products.filter((p) => p.isLow);
  return (
    <>
      {(!status.isOpen || lowBottles.length > 0 || low.length > 0) && (
        <div role="status" className="pita">
          {!status.isOpen && (
            <p className="pita-tutup">
              <WarningIcon />
              <span>
                <strong className="font-semibold">Toko sedang tutup.</strong> Pembeli tidak bisa memesan.{" "}
                <Link href="/toko" className="tautan">
                  Buka toko
                </Link>
              </span>
            </p>
          )}
          {lowBottles.length > 0 && (
            <p>
              <WarningIcon />
              <span>
                <strong className="font-semibold">Stok botol menipis: {lowBottles.map((p) => `${sizeLabel(p.sizeMl)} tinggal ${p.stock}`).join(", ")}.</strong> Pembeli online tidak bisa memesan bila stok habis.{" "}
                <Link href={`/toko/produk?ukuran=${lowBottles[0].sizeMl}`} className="tautan">
                  Catat produksi
                </Link>
              </span>
            </p>
          )}
          {low.length > 0 && (
            <p>
              <WarningIcon />
              <span>
                <strong className="font-semibold">Stok bahan menipis, segera belanja:</strong>{" "}
                {low.map((i) => `${i.name} (${formatQuantity(i.stock)} ${i.unit})`).join(", ")}.{" "}
                <Link href="/toko/bahan" className="tautan">
                  Buka bahan
                </Link>
              </span>
            </p>
          )}
        </div>
      )}
      {children}
    </>
  );
}

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="toko">
      {/* Di tablet dan desktop, logo dan tombol pasang ada di lajur kiri. */}
      <header className="flex items-center gap-2.5 px-4 pb-1 pt-[max(12px,env(safe-area-inset-top))] md:hidden">
        <BrandLogo className="h-9 w-9 ring-1 ring-kulit/15" />
        <span className="font-semibold">
          Biwell Shot <span className="font-normal text-kulit-muda">Kasir</span>
        </span>
        <span className="ml-auto">
          <InstallButton className="tombol tombol-garis tombol-kecil" />
        </span>
      </header>
      <main>
        <Suspense fallback={<Loading />}>
          <Guard>{children}</Guard>
        </Suspense>
      </main>
      <ShopNav />
    </div>
  );
}
