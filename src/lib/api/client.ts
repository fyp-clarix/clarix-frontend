import createClient, { type Middleware } from "openapi-fetch";
import { clearCsrfToken, getCsrfToken, setCsrfToken } from "./csrf";
import type { paths } from "./schema";

const CSRF_HEADER = "X-CSRF-Token";
const UNSAFE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const CSRF_PATH = "/api/v1/auth/csrf";

// A 401 from these is an expected answer, not an expired session:
// login means bad credentials, me means logged out.
const NO_REDIRECT_ON_401 = new Set(["/api/v1/auth/login", "/api/v1/auth/me"]);

// Unsent copies of unsafe requests, kept so a CSRF failure can be retried once.
// fetch consumes the original request's body.
const pendingRetries = new Map<string, Request>();

// Shared so concurrent CSRF failures trigger a single refresh.
let csrfRefresh: Promise<string | null> | null = null;

export function refreshCsrfToken(): Promise<string | null> {
  csrfRefresh ??= (async () => {
    try {
      const response = await fetch(CSRF_PATH, { credentials: "same-origin" });
      if (!response.ok) return null;
      const { csrfToken } = (await response.json()) as { csrfToken: string };
      setCsrfToken(csrfToken);
      return csrfToken;
    } finally {
      csrfRefresh = null;
    }
  })();
  return csrfRefresh;
}

function redirectToLogin() {
  clearCsrfToken();
  if (typeof window === "undefined" || window.location.pathname === "/login") return;
  const next = window.location.pathname + window.location.search;
  // A full navigation, not the router: this runs outside React and also drops all in-memory auth state.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign(`/login?next=${encodeURIComponent(next)}`);
}

async function isCsrfFailure(response: Response): Promise<boolean> {
  if (response.status !== 403) return false;
  try {
    const body = (await response.clone().json()) as { message?: unknown };
    return body.message === "Invalid CSRF token";
  } catch {
    return false;
  }
}

const authMiddleware: Middleware = {
  onRequest({ request, id }) {
    if (!UNSAFE_METHODS.has(request.method)) return;
    const csrfToken = getCsrfToken();
    if (csrfToken) request.headers.set(CSRF_HEADER, csrfToken);
    pendingRetries.set(id, request.clone());
    return request;
  },

  async onResponse({ response, schemaPath, id }) {
    const retry = pendingRetries.get(id);
    pendingRetries.delete(id);

    if (response.status === 401) {
      if (!NO_REDIRECT_ON_401.has(schemaPath)) redirectToLogin();
      return;
    }

    if (!retry || !(await isCsrfFailure(response))) return;

    const token = await refreshCsrfToken();
    if (!token) {
      redirectToLogin();
      return;
    }
    retry.headers.set(CSRF_HEADER, token);
    // Plain fetch, not the client, so a second CSRF failure is returned rather than retried again.
    const retried = await fetch(retry);
    if (retried.status === 401) redirectToLogin();
    return retried;
  },

  onError({ id }) {
    pendingRetries.delete(id);
  },
};

// Paths in the schema already start with /api/v1, and the browser calls the same origin.
export const api = createClient<paths>();
api.use(authMiddleware);
