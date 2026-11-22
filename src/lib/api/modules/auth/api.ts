import { api } from "../../client";
import { imageBody, type UploadedImage } from "../../upload";
import { clearCsrfToken, setCsrfToken } from "../../csrf";
import { ApiError, unwrap } from "../../errors";
import type { Account, LoginBody, RegisterBody, RegisteredAccount } from "./types";

// Does not log in; the caller sends the user to /login afterwards.
export async function register(body: RegisterBody): Promise<RegisteredAccount> {
  return unwrap(await api.POST("/api/v1/auth/register", { body }));
}

// Throws ApiError 401 for a wrong email or password.
export async function login(body: LoginBody): Promise<Account> {
  const { csrfToken, ...account } = unwrap(await api.POST("/api/v1/auth/login", { body }));
  setCsrfToken(csrfToken);
  return account;
}

// The token is cleared even if the request fails; a 401 means the session had already ended.
export async function logout(): Promise<void> {
  try {
    unwrap(await api.POST("/api/v1/auth/logout"));
  } catch (error) {
    if (!(error instanceof ApiError && error.status === 401)) throw error;
  } finally {
    clearCsrfToken();
  }
}

// Also stores the token, so a reload can restore it.
export async function getCsrf(): Promise<string> {
  const { csrfToken } = unwrap(await api.GET("/api/v1/auth/csrf"));
  setCsrfToken(csrfToken);
  return csrfToken;
}

// null when logged out.
export async function me(): Promise<Account | null> {
  const result = await api.GET("/api/v1/auth/me");
  if (result.response.status === 401) return null;
  return unwrap(result);
}

// The signed-in account's profile picture. Throws ApiError 400 for a file that isn't a JPEG, PNG or
// WebP image and 413 above 5 MB. Shown only to signed-in viewers, never on public pages.
export async function uploadAvatar(file: File): Promise<UploadedImage> {
  return unwrap(await api.PUT("/api/v1/auth/me/avatar", imageBody(file)));
}

export async function removeAvatar(): Promise<void> {
  unwrap(await api.DELETE("/api/v1/auth/me/avatar"));
}
