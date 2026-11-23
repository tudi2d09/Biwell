import Link from "next/link";
import { MenuListSearch } from "@/components/warung/MenuListSearch";
import { requireAdmin } from "@/server/auth";
import { requestDb } from "@/server/request-db";
import { listMenusForAdmin } from "@/server/menus";
import { imageUrl } from "@/server/images";

export const metadata = { title: "Menu — YANBENJO" };

export default async function MenuListPage() {
  await requireAdmin();
  const menus = await listMenusForAdmin(await requestDb());
  return (
    <div className="px-4 py-4">
      <div className="flex items-center gap-3">
        <h1 className="text-2xl font-extrabold tracking-tight">Menu</h1>
        <Link href="/warung/menu/baru" className="ml-auto rounded-xl bg-daun px-4 py-2 font-bold text-white">
          Tambah menu
        </Link>
      </div>
      {menus.length === 0 ? (
        <p className="mt-10 text-center text-abu">Belum ada menu. Tambahkan menu pertama beserta komposisi bahannya.</p>
      ) : (
        <MenuListSearch
          menus={menus.map((m) => ({
            id: m.id,
            name: m.name,
            category: m.category,
            description: m.description,
            imageUrl: imageUrl(m.imageId),
            price: m.breakdown.price,
            active: m.active,
            available: m.available,
          }))}
        />
      )}
    </div>
  );
}
