import type { Viewport } from "next";
import localFont from "next/font/local";
import { ShopHeader } from "@/components/ShopHeader";
import "./pembeli.css";

// Geologica (OFL, lihat src/app/fonts/OFL.txt), huruf yang sama dengan web profil.
const geologica = localFont({ src: "../fonts/geologica.woff2", variable: "--font-geologica", weight: "100 900" });
const tajam = localFont({ src: "../fonts/geologica-sharp.woff2", variable: "--font-geologica-tajam", weight: "700" });

export const viewport: Viewport = { themeColor: "#ffffff", viewportFit: "cover" };

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`pembeli ${geologica.variable} ${tajam.variable}`}>
      <ShopHeader />
      <main className="flex w-full flex-1 flex-col">{children}</main>
    </div>
  );
}
