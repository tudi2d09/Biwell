import type { Metadata, Viewport } from "next";
import "./toko.css";

// Halaman toko dipasang sebagai aplikasi terpisah: "Biwell Shot Kasir".
export const metadata: Metadata = {
  applicationName: "Biwell Shot Kasir",
  manifest: "/kasir.webmanifest",
  appleWebApp: { capable: true, title: "Kasir Biwell Shot", statusBarStyle: "default" },
  icons: { icon: "/icon.png", apple: "/biwell-kasir-apple.png" },
};

export const viewport: Viewport = { themeColor: "#ffffff", viewportFit: "cover" };

export default function ShopLayout({ children }: LayoutProps<"/toko">) {
  return <div className="biwell flex flex-1 flex-col">{children}</div>;
}
