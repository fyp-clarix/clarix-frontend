import type { FieldValues, Path, UseFormSetError } from "react-hook-form";

// Thrown for any non-2xx response. messages holds the backend's message(s); a 400 uses "field: message".
export class ApiError extends Error {
  readonly status: number;
  readonly messages: string[];

  constructor(status: number, messages: string[]) {
    super(messages.join("; ") || `Request failed with status ${status}`);
    this.name = "ApiError";
    this.status = status;
    this.messages = messages;
  }
}

// openapi-fetch returns errors instead of throwing; TanStack Query needs a throw.
// Checks response.ok because an error response with an empty body has no error value.
export function unwrap<T>(result: { data?: T; error?: unknown; response: Response }): T {
  if (result.response.ok) return result.data as T;

  const message = (result.error as { message?: unknown } | undefined)?.message;
  const messages = Array.isArray(message) ? message.map(String) : typeof message === "string" ? [message] : [];

  throw new ApiError(result.response.status, messages);
}

// Puts each 400 "field: message" on the matching form field.
// Returns the messages no listed field took, for a toast; a non-400 error returns its whole message.
export function applyFieldErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly Path<T>[],
): string[] {
  if (!(error instanceof ApiError)) return [error instanceof Error ? error.message : String(error)];
  if (error.status !== 400) return [error.message];

  const rest: string[] = [];
  for (const text of error.messages) {
    const separator = text.indexOf(": ");
    const field = fields.find((f) => f === text.slice(0, separator));
    if (separator > 0 && field) setError(field, { type: "server", message: text.slice(separator + 2) });
    else rest.push(text);
  }
  return rest;
}

/** The backend's own message for a refusal, or a fallback for anything unexpected. */
export function errorMessage(error: unknown, fallback: string) {
  return error instanceof ApiError && error.messages[0] ? error.messages[0] : fallback;
}
