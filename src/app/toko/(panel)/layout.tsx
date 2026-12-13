import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { currentAdmin } from "@/server/auth";
import { requestDb } from "@/server/request-db";
import { listLowStock } from "@/server/ingredients";
import { getShopStatus } from "@/server/settings";
import { getProduct } from "@/server/product";
import { formatQuantity } from "@/lib/money";
import { logout } from "./actions";
import { BrandLogo } from "@/components/BrandLogo";
import { InstallButton } from "@/components/warung/InstallButton";

const NAV = [
  { href: "/toko", label: "Pesanan" },
  { href: "/toko/pesanan-baru", label: "Pesanan baru" },
  { href: "/toko/produk", label: "Harga Produk" },
  { href: "/toko/bahan", label: "Bahan" },
  { href: "/toko/riwayat", label: "Riwayat" },
  { href: "/toko/laporan", label: "Laporan" },
  { href: "/toko/pengaturan", label: "Pengaturan" },
];

async function Guard({ children }: { children: React.ReactNode }) {
  const admin = await currentAdmin();
  if (!admin) redirect("/toko/login");
  const db = await requestDb();
  const [low, status, product] = await Promise.all([listLowStock(db), getShopStatus(db, new Date()), getProduct(db)]);
  return (
    <>
      {!status.isOpen && (
        <div role="status" className="bg-sambal text-white">
          <p className="mx-auto max-w-5xl px-4 py-2 text-sm font-semibold">
            Toko sedang TUTUP. Pembeli tidak bisa memesan.{" "}
            <Link href="/toko" className="underline">
              Buka toko
            </Link>
          </p>
        </div>
      )}
      {product.isLow && (
        <div role="status" className="bg-kunyit-muda border-b border-kunyit/40">
          <p className="mx-auto max-w-5xl px-4 py-2 text-sm font-semibold">
            Stok botol tinggal {product.stock}. Pembeli online tidak bisa memesan bila stok habis.{" "}
            <Link href="/toko/produk" className="underline">
              Catat produksi
            </Link>
          </p>
        </div>
      )}
      {low.length > 0 && (
        <div role="status" className="bg-sambal-muda text-sambal border-b border-sambal/20">
          <p className="mx-auto max-w-5xl px-4 py-2 text-sm font-semibold">
            Stok bahan menipis, segera belanja:{" "}
            {low.map((i, n) => (
              <span key={i.id}>
                {n > 0 && ", "}
                {i.name} ({formatQuantity(i.stock)} {i.unit})
              </span>
            ))}
            .{" "}
            <Link href="/toko/bahan" className="underline">
              Buka bahan
            </Link>
          </p>
        </div>
      )}
      {children}
    </>
  );
}

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="bg-daun-tua text-white">
        <div className="mx-auto max-w-5xl px-4 flex items-center gap-4 h-12">
          <Link href="/toko" className="flex items-center gap-2 font-extrabold tracking-tight">
            <BrandLogo />
            Biwell Shot
          </Link>
          <span className="text-white/70 text-sm">Toko</span>
          <span className="ml-auto">
            <InstallButton />
          </span>
          <form action={logout}>
            <button className="text-sm font-semibold text-white/90 hover:text-white">Keluar</button>
          </form>
        </div>
        <nav aria-label="Menu toko" className="mx-auto max-w-5xl px-2 flex gap-1 overflow-x-auto pb-2">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="shrink-0 rounded-lg px-3 py-1.5 text-sm font-semibold text-white/85 hover:bg-white/10 hover:text-white">
              {n.label}
            </Link>
          ))}
        </nav>
      </header>
      <main className="flex-1 w-full mx-auto max-w-5xl">
        <Suspense fallback={<p className="px-4 py-10 text-abu">Memuat…</p>}>
          <Guard>{children}</Guard>
        </Suspense>
      </main>
    </>
  );
}
