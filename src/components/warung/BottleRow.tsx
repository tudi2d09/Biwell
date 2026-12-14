type Props = {
  quantity: number;
  filled: boolean;
  /** Tanpa angka, untuk tempat yang sudah menulis jumlahnya sendiri. */
  hideCount?: boolean;
};

/** Botol yang harus disiapkan untuk satu pesanan: kosong selama belum dibayar, terisi setelah lunas. */
export function BottleRow({ quantity, filled, hideCount = false }: Props) {
  const drawn = Math.min(quantity, hideCount ? 12 : 8);
  return (
    <div className={`jajar ${hideCount ? "jajar-tengah" : ""}`}>
      <div aria-hidden className="jajar-botol">
        {Array.from({ length: drawn }, (_, i) => (
          <span key={i}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={filled ? "/ui/botol-isi.webp" : "/ui/botol-kosong.webp"} alt="" width={373} height={820} />
          </span>
        ))}
      </div>
      {!hideCount && (
        <p className="jajar-jumlah">
          <b>{quantity}</b> botol
        </p>
      )}
    </div>
  );
}
