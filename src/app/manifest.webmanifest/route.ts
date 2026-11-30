import { manifestResponse } from "@/lib/pwa-manifest";

/** Manifest aplikasi pembeli (Biwell Shot). */
export function GET() {
  return manifestResponse("pembeli");
}
