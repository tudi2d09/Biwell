import { ShopHeader } from "@/components/ShopHeader";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <ShopHeader />
      <main className="flex-1 w-full mx-auto max-w-xl">{children}</main>
    </>
  );
}
