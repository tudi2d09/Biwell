import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { PwaRegister } from "@/components/PwaRegister";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  preload: false, // hanya dipakai halaman toko; halaman pembeli memakai Geologica
});

export const metadata: Metadata = {
  title: "Biwell Shot",
  description: "Pesan ginger shot Biwell Shot langsung dari HP, ambil di toko atau diantar.",
  applicationName: "Biwell Shot",
  // Aplikasi pembeli. Halaman /warung menimpanya dengan manifest kasir (src/app/toko/layout.tsx).
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon.png", apple: "/apple-icon.png" },
  // Saat dipasang ke layar utama iPhone: tampil seperti aplikasi, tanpa bilah Safari.
  appleWebApp: { capable: true, title: "Biwell Shot", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={`${jakarta.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans">
        {children}
        <PwaRegister />
      </body>
    </html>
  );
}
