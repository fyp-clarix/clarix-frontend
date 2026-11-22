import { NextResponse, type NextRequest } from "next/server";

// Must match SESSION_COOKIE_NAME in clarix-backend.
const SESSION_COOKIE = "clarix_session";

// Pages anyone may open. Every other page needs a session, so a new page is protected by default.
const PUBLIC_PATHS = new Set(["/", "/login", "/register", "/organizations", "/events"]);
// Public pages with an id in the path: one public event, but not /events/{id}/requests/new below it.
const PUBLIC_PATTERNS = [/^\/events\/[^/]+$/];

const isPublic = (path: string) => PUBLIC_PATHS.has(path) || PUBLIC_PATTERNS.some((pattern) => pattern.test(path));

// Checks presence only: the cookie is HttpOnly and opaque, so the backend decides whether it is valid.
// An expired session still gets through here and is redirected by the API client's 401 handling.
export function proxy(request: NextRequest) {
  if (isPublic(request.nextUrl.pathname)) return NextResponse.next();
  if (request.cookies.has(SESSION_COOKIE)) return NextResponse.next();

  const login = new URL("/login", request.url);
  login.searchParams.set("next", request.nextUrl.pathname + request.nextUrl.search);
  return NextResponse.redirect(login);
}

export const config = {
  // Skip the backend API (it protects itself), Next internals and files with an extension (public/ assets).
  matcher: ["/((?!api/|_next/|.*\\..*).*)"],
};
