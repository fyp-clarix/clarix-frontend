import { NextResponse, type NextRequest } from "next/server";

// Must match SESSION_COOKIE_NAME in clarix-backend.
const SESSION_COOKIE = "clarix_session";

// Checks presence only: the cookie is HttpOnly and opaque, so the backend decides whether it is valid.
// An expired session still gets through here and is redirected by the API client's 401 handling.
export function proxy(request: NextRequest) {
  if (request.cookies.has(SESSION_COOKIE)) return NextResponse.next();

  const login = new URL("/login", request.url);
  login.searchParams.set("next", request.nextUrl.pathname + request.nextUrl.search);
  return NextResponse.redirect(login);
}

export const config = {
  matcher: ["/account/:path*", "/admin/:path*"],
};
