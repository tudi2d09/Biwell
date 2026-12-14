import type { MetadataRoute } from "next";

export type PwaApp = "pembeli" | "kasir";

/**
 * Dua aplikasi terpisah di satu situs:
 * - "pembeli": beranda pemesanan (/), dipasang pembeli lewat scan QR.
 * - "kasir": halaman toko (/toko), dipasang di HP/tablet kasir.
 * id berbeda sehingga keduanya bisa terpasang berdampingan di HP yang sama.
 */
export function buildManifest(app: PwaApp): MetadataRoute.Manifest {
  const base = {
    lang: "id",
    display: "standalone" as const,
    orientation: "portrait" as const,
  };
  if (app === "kasir") {
    return {
      ...base,
      background_color: "#3b1c08",
      id: "/toko",
      name: "Biwell Shot Kasir",
      short_name: "Kasir",
      description: "Terima pesanan, harga produk, stok, dan laporan Biwell Shot.",
      start_url: "/toko",
      scope: "/toko",
      theme_color: "#ffffff",
      icons: [
        { src: "/biwell-kasir-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
        { src: "/biwell-kasir-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
        { src: "/biwell-kasir-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      ],
      shortcuts: [
        { name: "Pesanan baru", short_name: "Pesanan baru", url: "/toko/pesanan-baru", icons: [{ src: "/biwell-kasir-192.png", sizes: "192x192" }] },
        { name: "Harga Produk", short_name: "Produk", url: "/toko/produk", icons: [{ src: "/biwell-kasir-192.png", sizes: "192x192" }] },
      ],
    };
  }
  return {
    ...base,
    background_color: "#ffffff",
    id: "/",
    name: "Biwell Shot",
    short_name: "Biwell Shot",
    description: "Pesan ginger shot Biwell Shot langsung dari HP, ambil di toko atau diantar.",
    start_url: "/",
    scope: "/",
    theme_color: "#ffffff",
    icons: [
      { src: "/biwell-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/biwell-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/biwell-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

export function manifestResponse(app: PwaApp): Response {
  return new Response(JSON.stringify(buildManifest(app)), {
    headers: { "Content-Type": "application/manifest+json; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}
