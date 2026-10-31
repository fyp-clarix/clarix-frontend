import { api } from "../../client";
import { unwrap } from "../../errors";

// Resolves when the backend is up; throws ApiError otherwise.
// The OpenAPI document declares no response body, so none is returned.
export async function health(): Promise<void> {
  unwrap(await api.GET("/api/v1/health"));
}
