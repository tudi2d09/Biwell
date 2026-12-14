const COLORS = ["bg-grafik-tua", "bg-grafik"];

/** Satu jumlah yang dibagi dua, misalnya HPP dan laba, atau Cash dan QRIS. Angkanya ditulis di dekatnya dengan kunci warna yang sama. */
export function SplitBar({ parts }: { parts: [number, number] }) {
  return (
    <div aria-hidden className="belah">
      {parts.map((value, i) => value > 0 && <span key={i} className={COLORS[i]} style={{ flexGrow: value }} />)}
    </div>
  );
}
