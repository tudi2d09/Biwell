"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import { logout } from "@/app/toko/(panel)/actions";
import { BrandLogo } from "@/components/BrandLogo";
import { BottleIcon, DownloadIcon, HistoryIcon, IngredientsIcon, LogoutIcon, MoreIcon, OrdersIcon, PlusIcon, ReportIcon, SettingsIcon } from "@/components/icons";
import { InstallButton } from "./InstallButton";

/** `short`: label di bilah bawah HP. `more`: di HP ada di dalam menu Lainnya. */
const NAV = [
  { href: "/toko", label: "Pesanan", Icon: OrdersIcon },
  { href: "/toko/pesanan-baru", label: "Pesanan baru", short: "Baru", Icon: PlusIcon },
  { href: "/toko/produk", label: "Harga produk", short: "Produk", Icon: BottleIcon },
  { href: "/toko/laporan", label: "Laporan", Icon: ReportIcon },
  { href: "/toko/bahan", label: "Bahan", Icon: IngredientsIcon, more: true },
  { href: "/toko/riwayat", label: "Riwayat", Icon: HistoryIcon, more: true },
  { href: "/toko/pengaturan", label: "Pengaturan", Icon: SettingsIcon, more: true },
];
const MORE = NAV.filter((n) => n.more);

/** Navigasi toko: bilah bawah di HP, lajur kiri di tablet dan desktop. */
export function ShopNav() {
  const path = usePathname();
  const menu = useRef<HTMLDivElement>(null);
  const current = (href: string) => (path === href ? "page" : undefined);

  return (
    <>
      <nav aria-label="Menu toko" className="nav-toko">
        <Link href="/toko" className="nav-merek">
          <BrandLogo className="h-12 w-12" />
          <span className="text-lg font-semibold leading-tight max-[1199px]:sr-only">
            Biwell Shot
            <span className="block text-base font-normal text-[#f3dfcf]">Kasir</span>
          </span>
        </Link>
        {NAV.map(({ href, label, short, Icon, more }) => (
          <Link key={href} href={href} aria-current={current(href)} className={`nav-butir ${more ? "nav-jauh" : ""}`}>
            <span className="nav-ikon">
              <Icon />
            </span>
            <span className={short ? "nav-pendek" : undefined}>{short ?? label}</span>
            {short && <span className="nav-panjang">{label}</span>}
          </Link>
        ))}
        <button type="button" popoverTarget="menu-lainnya" data-aktif={MORE.some((n) => n.href === path) || undefined} className="nav-butir nav-buka">
          <span className="nav-ikon">
            <MoreIcon />
          </span>
          Lainnya
        </button>
        <div className="nav-bawah">
          <InstallButton className="nav-butir">
            <span className="nav-ikon">
              <DownloadIcon />
            </span>
          </InstallButton>
          <form action={logout}>
            <button className="nav-butir">
              <span className="nav-ikon">
                <LogoutIcon />
              </span>
              Keluar
            </button>
          </form>
        </div>
      </nav>

      {/* Di luar nav supaya tidak ikut mewarisi warna gelapnya. Tertutup sendiri saat diketuk di luar atau menekan Esc. */}
      <div ref={menu} id="menu-lainnya" popover="auto" className="nav-lainnya">
        {MORE.map(({ href, label, Icon }) => (
          <Link key={href} href={href} aria-current={current(href)} onClick={() => menu.current?.hidePopover?.()}>
            <Icon />
            {label}
          </Link>
        ))}
        <form action={logout} className="mt-2 border-t border-kulit/15 pt-2">
          <button>
            <LogoutIcon />
            Keluar
          </button>
        </form>
      </div>
    </>
  );
}
