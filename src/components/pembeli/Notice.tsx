/** Halaman pesan tunggal untuk pembeli (habis, tutup, tidak ditemukan): satu gambar, satu judul, satu jalan keluar. */
export function Notice({ picture, title, children }: { picture: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center gap-8 px-6 pb-16 pt-6 text-center sm:flex-row sm:gap-16 sm:text-left">
      <div className="relative grid shrink-0 place-items-center">
        <span aria-hidden className="absolute -inset-x-16 inset-y-4 -z-10 rounded-full bg-[radial-gradient(closest-side,rgb(255_190_40/0.34),transparent)]" />
        {picture}
      </div>
      <div className="max-w-md text-lg text-kulit-muda">
        <h1 className="mb-4 text-5xl text-kulit sm:text-6xl">{title}</h1>
        {children}
      </div>
    </div>
  );
}
