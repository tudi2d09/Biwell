import type { MetadataRoute } from "next";

export type PwaApp = "pembeli" | "kasir";

/**
 * Dua aplikasi terpisah di satu situs:
 * - "pembeli": beranda pemesanan (/), dipasang pembeli lewat scan QR.
 * - "kasir": halaman warung (/warung), dipasang di HP/tablet kasir.
 * id berbeda sehingga keduanya bisa terpasang berdampingan di HP yang sama.
 */
export function buildManifest(app: PwaApp): MetadataRoute.Manifest {
  const base = {
    lang: "id",
    display: "standalone" as const,
    orientation: "portrait" as const,
    background_color: "#f7f8f5",
  };
  if (app === "kasir") {
    return {
      ...base,
      id: "/warung",
      name: "YANBENJO Kasir",
      short_name: "Kasir",
      description: "Terima pesanan, stok, menu, dan laporan warung YANBENJO.",
      start_url: "/warung",
      scope: "/warung",
      theme_color: "#164d2a",
      icons: [
        { src: "/kasir-icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
        { src: "/kasir-icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
        { src: "/kasir-icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      ],
      shortcuts: [
        { name: "Pesanan baru", short_name: "Pesanan baru", url: "/warung/pesanan-baru", icons: [{ src: "/kasir-icon-192.png", sizes: "192x192" }] },
        { name: "Stok", short_name: "Stok", url: "/warung/stok", icons: [{ src: "/kasir-icon-192.png", sizes: "192x192" }] },
      ],
    };
  }
  return {
    ...base,
    id: "/",
    name: "YANBENJO",
    short_name: "YANBENJO",
    description: "Pesan makanan di warung YANBENJO langsung dari HP.",
    start_url: "/",
    scope: "/",
    theme_color: "#1f6b3a",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

export function manifestResponse(app: PwaApp): Response {
  return new Response(JSON.stringify(buildManifest(app)), {
    headers: { "Content-Type": "application/manifest+json; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}
