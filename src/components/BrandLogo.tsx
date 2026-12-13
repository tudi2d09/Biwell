/** Logo Biwell Shot di atas lingkaran putih. `src` mengganti logo bawaan (logo unggahan dari Pengaturan). */
export function BrandLogo({ src, className = "h-8 w-8" }: { src?: string | null; className?: string }) {
  return (
    <span className={`${className} flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-white`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src ?? "/logo.png"} alt="" className={src ? "h-full w-full object-cover" : "h-[68%] w-auto"} />
    </span>
  );
}
