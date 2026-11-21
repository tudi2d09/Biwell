import type { Metadata, Viewport } from "next";

// Halaman warung dipasang sebagai aplikasi terpisah: "YANBENJO Kasir".
export const metadata: Metadata = {
  applicationName: "YANBENJO Kasir",
  manifest: "/kasir.webmanifest",
  appleWebApp: { capable: true, title: "Kasir YANBENJO", statusBarStyle: "default" },
  icons: { apple: "/kasir-apple-icon.png" },
};

export const viewport: Viewport = {
  themeColor: "#164d2a",
};

export default function WarungLayout({ children }: { children: React.ReactNode }) {
  return children;
}
