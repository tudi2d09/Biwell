// Membuat kartu QR code siap cetak untuk ditempel di meja/dinding.
// Pemakaian: npm run qr:card -- https://alamat-aplikasi.vercel.app [file-keluaran.png]
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import QRCode from "qrcode";
import { ImageResponse } from "next/og";

// Ukuran A6 pada 300 dpi (10,5 × 14,8 cm).
const W = 1240;
const H = 1748;

function Card({ qr, url, shopName }: { qr: string; url: string; shopName: string }) {
  const host = url.replace(/^https?:\/\//, "").replace(/\/$/, "");
  const steps = ["Scan QR code dengan kamera HP", "Pilih makan di tempat atau dibungkus", "Pesan, lalu bayar di kasir (Cash/QRIS)"];
  return (
    <div style={{ width: W, height: H, background: "#1f6b3a", display: "flex", flexDirection: "column", alignItems: "center", padding: 80 }}>
      <div style={{ color: "#ffffff", fontSize: 110, fontWeight: 700, letterSpacing: -2, display: "flex" }}>{shopName}</div>
      <div style={{ marginTop: 10, width: 260, height: 18, borderRadius: 18, background: "#f2b705", display: "flex" }} />
      <div style={{ marginTop: 50, color: "#ffffff", fontSize: 64, display: "flex" }}>Pesan dari HP, tanpa antre</div>
      <div style={{ marginTop: 60, background: "#ffffff", borderRadius: 48, padding: 50, display: "flex" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={qr} width={760} height={760} alt="" />
      </div>
      <div style={{ marginTop: 60, display: "flex", flexDirection: "column", gap: 22 }}>
        {steps.map((s, i) => (
          <div key={s} style={{ display: "flex", alignItems: "center", gap: 28, color: "#ffffff", fontSize: 46 }}>
            <div style={{ width: 70, height: 70, borderRadius: 70, background: "#f2b705", color: "#1a1d1a", fontSize: 44, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center" }}>
              {String(i + 1)}
            </div>
            <div style={{ display: "flex" }}>{s}</div>
          </div>
        ))}
      </div>
      <div style={{ marginTop: "auto", color: "#e4efe6", fontSize: 38, display: "flex" }}>{host}</div>
    </div>
  );
}

async function main() {
  const [url, out = "qr/qr-meja-yanbenjo.png", shopName = "Biwell Shot"] = process.argv.slice(2);
  if (!url || !/^https?:\/\/[^\s]+$/.test(url)) {
    console.error("Pemakaian: npm run qr:card -- https://alamat-aplikasi.vercel.app [file-keluaran.png]");
    process.exit(1);
  }
  const qr = await QRCode.toDataURL(url, { width: 760, margin: 1, errorCorrectionLevel: "M", color: { dark: "#1a1d1a", light: "#ffffff" } });
  const res = new ImageResponse(<Card qr={qr} url={url} shopName={shopName} />, { width: W, height: H });
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, Buffer.from(await res.arrayBuffer()));
  console.log(`Kartu QR untuk ${url} disimpan di ${out} (A6, 300 dpi).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
