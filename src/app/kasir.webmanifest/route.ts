import { manifestResponse } from "@/lib/pwa-manifest";

/** Manifest aplikasi kasir (Biwell Shot Kasir), dipakai oleh semua halaman /warung. */
export function GET() {
  return manifestResponse("kasir");
}
