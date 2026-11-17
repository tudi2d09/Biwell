import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // PGlite memuat file WASM-nya sendiri; jangan dibundel.
  serverExternalPackages: ["@electric-sql/pglite"],
  // Foto menu/QRIS (maks 1 MB setelah diperkecil di HP) + overhead multipart.
  experimental: {
    serverActions: { bodySizeLimit: "2mb" },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
