import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { currentAdmin } from "@/server/auth";
import { requestDb } from "@/server/request-db";
import { listLowStock } from "@/server/ingredients";
import { getShopStatus } from "@/server/settings";
import { formatQuantity } from "@/lib/money";
import { logout } from "./actions";
import { InstallButton } from "@/components/warung/InstallButton";

const NAV = [
  { href: "/warung", label: "Pesanan" },
  { href: "/warung/pesanan-baru", label: "Pesanan baru" },
  { href: "/warung/stok", label: "Stok" },
  { href: "/warung/menu", label: "Menu" },
  { href: "/warung/riwayat", label: "Riwayat" },
  { href: "/warung/laporan", label: "Laporan" },
  { href: "/warung/pengaturan", label: "Pengaturan" },
];

async function Guard({ children }: { children: React.ReactNode }) {
  const admin = await currentAdmin();
  if (!admin) redirect("/warung/login");
  const db = await requestDb();
  const [low, status] = await Promise.all([listLowStock(db), getShopStatus(db, new Date())]);
  return (
    <>
      {!status.isOpen && (
        <div role="status" className="bg-sambal text-white">
          <p className="mx-auto max-w-5xl px-4 py-2 text-sm font-semibold">
            Warung sedang TUTUP. Pembeli tidak bisa memesan.{" "}
            <Link href="/warung" className="underline">
              Buka warung
            </Link>
          </p>
        </div>
      )}
      {low.length > 0 && (
        <div role="status" className="bg-sambal-muda text-sambal border-b border-sambal/20">
          <p className="mx-auto max-w-5xl px-4 py-2 text-sm font-semibold">
            Stok menipis, segera restok:{" "}
            {low.map((i, n) => (
              <span key={i.id}>
                {n > 0 && ", "}
                {i.name} ({formatQuantity(i.stock)} {i.unit})
              </span>
            ))}
            .{" "}
            <Link href="/warung/stok" className="underline">
              Buka stok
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
          <Link href="/warung" className="font-extrabold tracking-tight">
            YANBENJO
          </Link>
          <span className="text-white/70 text-sm">Warung</span>
          <span className="ml-auto">
            <InstallButton />
          </span>
          <form action={logout}>
            <button className="text-sm font-semibold text-white/90 hover:text-white">Keluar</button>
          </form>
        </div>
        <nav aria-label="Menu warung" className="mx-auto max-w-5xl px-2 flex gap-1 overflow-x-auto pb-2">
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
