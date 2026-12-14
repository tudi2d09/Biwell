"use client";

import { Bottle } from "@/components/Bottle";

export default function PanelError({ retry }: { error: Error; retry: () => void }) {
  return (
    <div className="toko-isi flex flex-col items-start gap-6 sm:flex-row sm:items-center sm:gap-12">
      <Bottle level={0} className="h-44 max-sm:hidden" />
      <div className="max-w-lg">
        <h1>Halaman ini gagal dimuat</h1>
        <p className="mt-4 text-kulit-muda">Periksa koneksi internet, lalu coba lagi. Bila gambar yang diunggah terlalu besar, pilih gambar yang lebih kecil.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button type="button" onClick={retry} className="tombol tombol-jeruk">
            Coba lagi
          </button>
          <a href="/toko/login" className="tombol tombol-garis">
            Masuk ulang
          </a>
        </div>
      </div>
    </div>
  );
}
