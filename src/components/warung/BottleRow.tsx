import { bottleImage, bottleScale, sampleBottles } from "@/lib/sizes";

type Props = {
  /** Ukuran tiap botol, lihat expandBottles. */
  bottles: Array<number | null>;
  filled: boolean;
  /** Tanpa angka, untuk tempat yang sudah menulis jumlahnya sendiri. */
  hideCount?: boolean;
};

/** Botol yang harus disiapkan untuk satu pesanan: kosong selama belum dibayar, terisi setelah lunas. */
export function BottleRow({ bottles, filled, hideCount = false }: Props) {
  const shown = sampleBottles(bottles, hideCount ? 12 : 8);
  return (
    <div className={`jajar ${hideCount ? "jajar-tengah" : ""}`}>
      <div aria-hidden className="jajar-botol">
        {shown.map((size, i) => (
          <span key={i}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={bottleImage(size, filled)} alt="" width={373} height={820} style={{ height: 79 * bottleScale(size) }} />
          </span>
        ))}
      </div>
      {!hideCount && (
        <p className="jajar-jumlah">
          <b>{bottles.length}</b> botol
        </p>
      )}
    </div>
  );
}
