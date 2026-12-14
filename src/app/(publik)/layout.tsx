import type { Viewport } from "next";
import { ShopHeader } from "@/components/ShopHeader";
import "./pembeli.css";

export const viewport: Viewport = { themeColor: "#ffffff", viewportFit: "cover" };

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="biwell pembeli">
      <ShopHeader />
      <main className="flex w-full flex-1 flex-col">{children}</main>
    </div>
  );
}
