// Membuat ikon PWA Biwell Shot (PNG) ke public/ dan src/app/ dari public/logo.png.
// Jalankan ulang bila logo diubah: npx tsx scripts/generate-icons.tsx
import { readFileSync, writeFileSync } from "node:fs";
import { ImageResponse } from "next/og";

// Pembeli: latar putih. Kasir: latar cokelat tua, agar mudah dibedakan di layar HP.
const PEMBELI = "#ffffff";
const KASIR = "#3b1a06";

const png = readFileSync("public/logo.png");
const logo = `data:image/png;base64,${png.toString("base64")}`;
// Lebar dan tinggi asli dibaca dari header PNG.
const ratio = png.readUInt32BE(16) / png.readUInt32BE(20);

async function render(size: number, path: string, background: string, scale = 0.6) {
  // Skala 60% menjaga logo tetap utuh pada ikon "maskable" (dipotong bulat/kotak oleh Android).
  const height = Math.round(size * scale);
  const res = new ImageResponse(
    (
      <div style={{ width: size, height: size, background, display: "flex", alignItems: "center", justifyContent: "center" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logo} alt="" width={Math.round(height * ratio)} height={height} />
      </div>
    ),
    { width: size, height: size },
  );
  writeFileSync(path, Buffer.from(await res.arrayBuffer()));
  console.log(`${path} (${size}px)`);
}

async function main() {
  // Nama file ikut berganti bila logo berubah: Chrome memperbarui ikon aplikasi terpasang berdasarkan URL-nya.
  await render(192, "public/biwell-192.png", PEMBELI, 0.78);
  await render(512, "public/biwell-512.png", PEMBELI, 0.78);
  await render(512, "public/biwell-maskable-512.png", PEMBELI);
  await render(180, "public/biwell-apple.png", PEMBELI, 0.7);
  await render(64, "src/app/icon.png", "transparent", 0.96);
  await render(192, "public/biwell-kasir-192.png", KASIR, 0.78);
  await render(512, "public/biwell-kasir-512.png", KASIR, 0.78);
  await render(512, "public/biwell-kasir-maskable-512.png", KASIR);
  await render(180, "public/biwell-kasir-apple.png", KASIR, 0.7);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
