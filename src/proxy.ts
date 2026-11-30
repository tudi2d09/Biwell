import { NextResponse, type NextRequest } from "next/server";

// Pemeriksaan awal saja: tanpa cookie sesi → arahkan ke login.
// Halaman, server action, dan route toko tetap memanggil requireAdmin().
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === "/toko/login") return NextResponse.next();
  if (request.cookies.has("biwell_session")) return NextResponse.next();
  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Silakan login" }, { status: 401 });
  }
  return NextResponse.redirect(new URL("/toko/login", request.url));
}

export const config = {
  matcher: ["/toko/:path*", "/api/toko/:path*"],
};
