import { manifestResponse } from "@/lib/pwa-manifest";

/** Manifest aplikasi pembeli (YANBENJO). */
export function GET() {
  return manifestResponse("pembeli");
}
