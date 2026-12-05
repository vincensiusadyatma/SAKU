import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/session-cookie";

// Optimistic check only: no cookie means no session. Pages and actions still call requireUser(),
// which looks the token up in the database, so an expired or forged cookie is rejected there.
export function proxy(request: NextRequest) {
  if (request.cookies.has(SESSION_COOKIE)) return NextResponse.next();
  return NextResponse.redirect(new URL("/login", request.url));
}

export const config = {
  // api/mobile punya autentikasi sendiri (token), jadi tidak lewat cek cookie web.
  matcher: ["/((?!login|api/mobile|_next/static|_next/image|favicon.ico|icon.svg).*)"],
};
