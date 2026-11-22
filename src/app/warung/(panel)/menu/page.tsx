import Link from "next/link";
import { requireAdmin } from "@/server/auth";
import { requestDb } from "@/server/request-db";
import { listMenusForAdmin } from "@/server/menus";
import { imageUrl } from "@/server/images";
import { formatQuantity, formatRupiah } from "@/lib/money";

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
        <ul className="mt-4 divide-y divide-garis rounded-2xl bg-white border border-garis">
          {menus.map((m) => {
            const img = imageUrl(m.imageId);
            return (
              <li key={m.id}>
                <Link href={`/warung/menu/${m.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-nasi">
                  {img ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={img} alt="" className="h-14 w-14 rounded-xl object-cover" />
                  ) : (
                    <span aria-hidden className="h-14 w-14 rounded-xl bg-daun-muda text-daun font-extrabold grid place-items-center">
                      {m.name.charAt(0)}
                    </span>
                  )}
                  <span className="flex-1 min-w-0">
                    <span className="block font-bold truncate">{m.name}</span>
                    <span className="block text-sm text-abu">
                      {m.category ?? "Tanpa kategori"}, HPP {formatRupiah(Math.round(m.breakdown.hpp))}, margin {formatQuantity(m.breakdown.marginPercent)}%
                    </span>
                  </span>
                  <span className="text-right">
                    <span className="block text-lg font-extrabold tabular-nums">{formatRupiah(m.breakdown.price)}</span>
                    <span className="flex justify-end gap-1 text-xs font-bold">
                      {!m.active && <span className="rounded bg-garis px-1.5">Disembunyikan</span>}
                      {!m.available && <span className="rounded bg-sambal-muda px-1.5 text-sambal">Habis</span>}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
