// Membuat ikon PWA Biwell Shot (PNG) ke public/ dan src/app/.
// Jalankan ulang bila desain ikon diubah: npx tsx scripts/generate-icons.tsx
import { writeFileSync } from "node:fs";
import { ImageResponse } from "next/og";

type Palette = { bg: string; letter: string; bar: string };
// Pembeli: hijau daun. Kasir: kuning kunyit, agar mudah dibedakan di layar HP.
const PEMBELI: Palette = { bg: "#1f6b3a", letter: "#ffffff", bar: "#f2b705" };
const KASIR: Palette = { bg: "#f2b705", letter: "#164d2a", bar: "#164d2a" };

function Icon({ size, colors }: { size: number; colors: Palette }) {
  // Seluruh isi berada di dalam 70% tengah agar aman untuk ikon "maskable" (dipotong bulat/kotak oleh Android).
  return (
    <div
      style={{
        width: size,
        height: size,
        background: colors.bg,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {/* Huruf Y digambar sebagai garis tebal agar tegas tanpa perlu memuat font. */}
      <svg width={size * 0.36} height={size * 0.36} viewBox="0 0 100 100">
        <path d="M18 14 L50 52 L82 14 M50 52 L50 88" fill="none" stroke={colors.letter} strokeWidth="18" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <div style={{ marginTop: size * 0.03, width: size * 0.3, height: size * 0.055, borderRadius: size, background: colors.bar, display: "flex" }} />
    </div>
  );
}

async function render(size: number, path: string, colors: Palette = PEMBELI) {
  const res = new ImageResponse(<Icon size={size} colors={colors} />, { width: size, height: size });
  writeFileSync(path, Buffer.from(await res.arrayBuffer()));
  console.log(`${path} (${size}px)`);
}

async function main() {
  await render(192, "public/icon-192.png");
  await render(512, "public/icon-512.png");
  await render(180, "public/apple-icon.png");
  await render(64, "src/app/icon.png");
  await render(192, "public/kasir-icon-192.png", KASIR);
  await render(512, "public/kasir-icon-512.png", KASIR);
  await render(180, "public/kasir-apple-icon.png", KASIR);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
