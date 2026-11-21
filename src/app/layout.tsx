import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { PwaRegister } from "@/components/PwaRegister";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "YANBENJO",
  description: "Pesan makanan di warung YANBENJO langsung dari HP.",
  applicationName: "YANBENJO",
  // Aplikasi pembeli. Halaman /warung menimpanya dengan manifest kasir (src/app/warung/layout.tsx).
  manifest: "/manifest.webmanifest",
  icons: { apple: "/apple-icon.png" },
  // Saat dipasang ke layar utama iPhone: tampil seperti aplikasi, tanpa bilah Safari.
  appleWebApp: { capable: true, title: "YANBENJO", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#1f6b3a",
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
