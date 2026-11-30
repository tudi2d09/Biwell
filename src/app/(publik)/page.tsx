import Link from "next/link";
import { Suspense } from "react";
import { ClosedGate } from "@/components/ClosedGate";
import { requestDb } from "@/server/request-db";
import { getSettings } from "@/server/settings";

const choices = [
  {
    href: "/menu?tipe=DINE_IN",
    title: "Makan di tempat",
    hint: "Makanan diantar ke meja setelah dibayar",
    icon: (
      <svg viewBox="0 0 48 48" aria-hidden className="h-12 w-12">
        <ellipse cx="24" cy="28" rx="18" ry="8" fill="currentColor" opacity=".25" />
        <path d="M6 26c0 6 8 11 18 11s18-5 18-11" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
        <path d="M14 22c2-5 6-8 10-8s8 3 10 8" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    href: "/menu?tipe=TAKEAWAY",
    title: "Dibungkus",
    hint: "Dibawa pulang, dibungkus rapi",
    icon: (
      <svg viewBox="0 0 48 48" aria-hidden className="h-12 w-12">
        <path d="M10 18h28l-3 22H13z" fill="currentColor" opacity=".25" />
        <path d="M10 18h28l-3 22H13z M17 18v-4a7 7 0 0 1 14 0v4" fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
      </svg>
    ),
  },
];

const waChoice = {
  href: "/menu?tipe=WA",
  title: "Pesan lewat WhatsApp",
  hint: "Pesan dari mana saja, makan di tempat atau dibungkus. Pesanan dikirim lewat WhatsApp",
  icon: (
    <svg viewBox="0 0 48 48" aria-hidden className="h-12 w-12">
      <path d="M9 40l2.6-7.8A16 16 0 1 1 17 38.2z" fill="currentColor" opacity=".25" />
      <path d="M9 40l2.6-7.8A16 16 0 1 1 17 38.2z" fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
      <path d="M18 19c.6 4 3.4 7 7.6 8.6l2.2-2.2 3.4 1.6-.8 3.2c-6.2.4-13.2-5.6-13.8-12l3.2-1 1.6 3.4z" fill="currentColor" />
    </svg>
  ),
};

export default function Beranda() {
  return (
    <Suspense fallback={<p className="px-4 py-10 text-abu">Memuat…</p>}>
      <ClosedGate>
        <Choices />
      </ClosedGate>
    </Suspense>
  );
}

async function Choices() {
  const s = await getSettings(await requestDb());
  const options = s.whatsappNumber ? [...choices, waChoice] : choices;
  return (
    <div className="px-4 pt-8 pb-12">
      <h1 className="text-3xl font-extrabold leading-tight tracking-tight">Mau makan di mana?</h1>
      <p className="mt-2 text-abu">Pilih dulu, lalu pesan menu langsung dari HP. Bayar di kasir dengan Cash atau QRIS.</p>
      <div className="mt-8 grid gap-4">
        {options.map((c) => (
          <Link
            key={c.href}
            href={c.href}
            className="group flex items-center gap-5 rounded-2xl bg-white border-2 border-garis px-5 py-6 text-daun active:scale-[.99] hover:border-daun transition"
          >
            {c.icon}
            <span className="flex-1">
              <span className="block text-xl font-bold text-tinta">{c.title}</span>
              <span className="block text-sm text-abu">{c.hint}</span>
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
