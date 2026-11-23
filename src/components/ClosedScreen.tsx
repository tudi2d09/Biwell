/** Layar untuk pembeli saat warung tutup: emotikon abu-abu, sedikit sedih, menangkupkan tangan. */
export function ClosedScreen({ message, shopName }: { message: string; shopName: string }) {
  return (
    <div className="flex flex-col items-center px-6 pt-14 pb-20 text-center">
      <svg viewBox="0 0 220 220" role="img" aria-label="Emotikon sedih menangkupkan tangan" className="h-48 w-48">
        {/* Wajah */}
        <circle cx="110" cy="78" r="58" fill="#d4d8d4" stroke="#a9aea9" strokeWidth="3" />
        {/* Alis sedih (ujung dalam terangkat) */}
        <path d="M70 52 Q82 44 94 50" fill="none" stroke="#7d837d" strokeWidth="5" strokeLinecap="round" />
        <path d="M126 50 Q138 44 150 52" fill="none" stroke="#7d837d" strokeWidth="5" strokeLinecap="round" />
        {/* Mata */}
        <ellipse cx="86" cy="72" rx="6" ry="8" fill="#5f665f" />
        <ellipse cx="134" cy="72" rx="6" ry="8" fill="#5f665f" />
        {/* Pipi */}
        <ellipse cx="74" cy="92" rx="9" ry="5" fill="#c4c9c4" />
        <ellipse cx="146" cy="92" rx="9" ry="5" fill="#c4c9c4" />
        {/* Mulut sedikit sedih */}
        <path d="M94 100 Q110 92 126 100" fill="none" stroke="#5f665f" strokeWidth="5" strokeLinecap="round" />

        {/* Tangan menangkup (gaya emoji 🙏) di depan dagu: dua telapak bertemu, jari ke atas */}
        <g stroke="#8f958f" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
          {/* Telapak kiri */}
          <path d="M110 118 C100 118 88 128 82 146 L70 186 C67 198 74 210 88 210 L110 210 Z" fill="#c2c7c2" />
          {/* Telapak kanan */}
          <path d="M110 118 C120 118 132 128 138 146 L150 186 C153 198 146 210 132 210 L110 210 Z" fill="#cbd0cb" />
        </g>
        {/* Ibu jari dan garis jari */}
        <g stroke="#8f958f" strokeWidth="2.5" strokeLinecap="round" fill="none">
          <path d="M84 170 C76 166 72 176 78 186" />
          <path d="M136 170 C144 166 148 176 142 186" />
          <path d="M100 130 L94 160" />
          <path d="M120 130 L126 160" />
        </g>
      </svg>
      <h1 className="mt-8 text-2xl font-extrabold leading-snug tracking-tight text-tinta">{message}</h1>
      <p className="mt-3 text-abu">{shopName} sedang tutup, jadi pesanan belum bisa diterima.</p>
    </div>
  );
}
