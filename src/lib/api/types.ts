// Shared helpers for the per-module types.ts files.

// The JSON body of an OpenAPI request body or response.
export type Json<T> = T extends { content: { "application/json": infer B } } ? B : never;
