import { manifestResponse } from "@/lib/pwa-manifest";

/** Manifest aplikasi kasir (YANBENJO Kasir), dipakai oleh semua halaman /warung. */
export function GET() {
  return manifestResponse("kasir");
}
