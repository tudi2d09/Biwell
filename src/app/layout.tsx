import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { PwaRegister } from "@/components/PwaRegister";

// Geologica (OFL, lihat src/app/fonts/OFL.txt), huruf yang sama dengan web profil.
const geologica = localFont({ src: "./fonts/geologica.woff2", variable: "--font-geologica", weight: "100 900" });
const tajam = localFont({ src: "./fonts/geologica-sharp.woff2", variable: "--font-geologica-tajam", weight: "700" });

export const metadata: Metadata = {
  title: "Biwell Shot",
  description: "Pesan ginger shot Biwell Shot langsung dari HP, ambil di toko atau diantar.",
  applicationName: "Biwell Shot",
  // Aplikasi pembeli. Halaman /toko menimpanya dengan manifest kasir (src/app/toko/layout.tsx).
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon.png", apple: "/biwell-apple.png" },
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
    <html lang="id" className={`${geologica.variable} ${tajam.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans">
        {children}
        <PwaRegister />
      </body>
    </html>
  );
}
