"use client";

import { Bottle } from "@/components/pembeli/Bottle";
import { Notice } from "@/components/pembeli/Notice";

export default function PublicError({ retry }: { error: Error; retry: () => void }) {
  return (
    <Notice picture={<Bottle level={0.12} className="h-[min(40dvh,340px)]" />} title="Halaman gagal dimuat.">
      <p>Periksa koneksi internetmu, lalu coba lagi. Kalau masih gagal, gangguannya ada di kami.</p>
      <button type="button" onClick={() => retry()} className="tombol tombol-jeruk mt-6 text-lg">
        Coba lagi
      </button>
    </Notice>
  );
}
