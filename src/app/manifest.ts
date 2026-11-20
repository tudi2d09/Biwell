import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "YANBENJO",
    short_name: "YANBENJO",
    description: "Pesan makanan di warung YANBENJO langsung dari HP.",
    lang: "id",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f7f8f5",
    theme_color: "#1f6b3a",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Kasir", short_name: "Kasir", description: "Buka halaman pesanan masuk", url: "/warung", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
      { name: "Pesan makanan", short_name: "Pesan", url: "/", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
