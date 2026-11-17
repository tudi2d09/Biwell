import { NextResponse, type NextRequest } from "next/server";

// Pemeriksaan awal saja: tanpa cookie sesi → arahkan ke login.
// Halaman, server action, dan route warung tetap memanggil requireAdmin().
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === "/warung/login") return NextResponse.next();
  if (request.cookies.has("kasir_session")) return NextResponse.next();
  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Silakan login" }, { status: 401 });
  }
  return NextResponse.redirect(new URL("/warung/login", request.url));
}

export const config = {
  matcher: ["/warung/:path*", "/api/warung/:path*"],
};
