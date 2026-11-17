"use client";

export default function PanelError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="px-4 py-10">
      <h1 className="text-xl font-extrabold">Terjadi kesalahan</h1>
      <p className="mt-2 text-abu">Halaman ini gagal dimuat. Periksa koneksi internet, lalu coba lagi. Bila gambar yang diunggah terlalu besar, pilih gambar yang lebih kecil.</p>
      <div className="mt-4 flex gap-2">
        <button onClick={reset} className="rounded-xl bg-daun px-4 py-2.5 font-bold text-white">
          Coba lagi
        </button>
        <a href="/warung/login" className="rounded-xl border-2 border-garis px-4 py-2 font-semibold">
          Masuk ulang
        </a>
      </div>
    </div>
  );
}
