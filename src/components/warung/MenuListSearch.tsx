"use client";

import Link from "next/link";
import { useState } from "react";
import { formatRupiah } from "@/lib/money";
import { matchesSearch } from "@/lib/search";

export type MenuListItem = {
  id: number;
  name: string;
  category: string | null;
  description: string | null;
  imageUrl: string | null;
  price: number;
  active: boolean;
  available: boolean;
};

/** Daftar menu warung dengan kolom cari. */
export function MenuListSearch({ menus }: { menus: MenuListItem[] }) {
  const [query, setQuery] = useState("");
  const shown = menus.filter((m) => matchesSearch([m.name, m.category, m.description], query));

  return (
    <>
      <label className="relative mt-4 block">
        <span className="sr-only">Cari menu</span>
        <svg viewBox="0 0 24 24" aria-hidden className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-abu" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <circle cx="11" cy="11" r="7" />
          <path d="M20 20l-3.5-3.5" />
        </svg>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={`Cari di ${menus.length} menu`}
          className="w-full rounded-xl border-2 border-garis bg-white py-2.5 pl-10 pr-4 focus:border-daun outline-none"
        />
      </label>

      {shown.length === 0 ? (
        <p className="mt-8 text-center text-abu">
          Tidak ada menu yang cocok dengan &quot;{query.trim()}&quot;.{" "}
          <button type="button" onClick={() => setQuery("")} className="font-semibold text-daun underline">
            Tampilkan semua
          </button>
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-garis rounded-2xl bg-white border border-garis">
          {shown.map((m) => (
            <li key={m.id}>
              <Link href={`/warung/menu/${m.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-nasi">
                {m.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={m.imageUrl} alt="" className="h-14 w-14 rounded-xl object-cover" />
                ) : (
                  <span aria-hidden className="h-14 w-14 rounded-xl bg-daun-muda text-daun font-extrabold grid place-items-center">
                    {m.name.charAt(0)}
                  </span>
                )}
                <span className="flex-1 min-w-0">
                  <span className="block font-bold truncate">{m.name}</span>
                  <span className="block text-sm text-abu">{m.category ?? "Tanpa kategori"}</span>
                  {m.description && <span className="text-sm text-abu line-clamp-2">{m.description}</span>}
                </span>
                <span className="text-right">
                  <span className="block text-lg font-extrabold tabular-nums">{formatRupiah(m.price)}</span>
                  <span className="flex justify-end gap-1 text-xs font-bold">
                    {!m.active && <span className="rounded bg-garis px-1.5">Disembunyikan</span>}
                    {!m.available && <span className="rounded bg-sambal-muda px-1.5 text-sambal">Habis</span>}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
