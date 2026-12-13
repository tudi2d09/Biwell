import type { Metadata, Viewport } from "next";

// Halaman toko dipasang sebagai aplikasi terpisah: "Biwell Shot Kasir".
export const metadata: Metadata = {
  applicationName: "Biwell Shot Kasir",
  manifest: "/kasir.webmanifest",
  appleWebApp: { capable: true, title: "Kasir Biwell Shot", statusBarStyle: "default" },
  icons: { icon: "/icon.png", apple: "/kasir-apple-icon.png" },
};

export const viewport: Viewport = {
  themeColor: "#164d2a",
};

export default function WarungLayout({ children }: { children: React.ReactNode }) {
  return children;
}
