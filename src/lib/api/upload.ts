// Multipart body for the image upload routes (PUT …/avatar, logo, cover, image). The generated type
// calls the file a string (format: binary); this sends the real File, and openapi-fetch leaves out
// Content-Type for FormData so the browser sets the multipart boundary.
export function imageBody(file: File) {
  return {
    body: { file: file as unknown as string },
    bodySerializer: (body: { file: string }) => {
      const form = new FormData();
      form.append("file", body.file as unknown as Blob);
      return form;
    },
  };
}

// The same for a route that takes several files under one field (POST /missions/{id}/completion: "photos").
export function imagesBody(files: File[], field = "photos") {
  return {
    body: { [field]: files as unknown as string[] } as { photos: string[] },
    bodySerializer: () => {
      const form = new FormData();
      for (const file of files) form.append(field, file);
      return form;
    },
  };
}

/** What an upload returns: the new picture's public URL. */
export type UploadedImage = { url: string };

/** Mirrors the backend's limits; the server checks again, by the file's bytes. */
export const IMAGE_LIMITS = { maxBytes: 5 * 1024 * 1024, types: ["image/jpeg", "image/png", "image/webp"] } as const;
