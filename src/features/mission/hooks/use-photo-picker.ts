"use client";

import { IMAGE_LIMITS } from "@/lib/api";
import { useEffect, useRef, useState } from "react";
import { PROOF_LIMITS } from "../constants";

export type PickedPhoto = { id: string; file: File; preview: string };

// What the browser can check before uploading. The server checks again, by the file's bytes.
function problemWith(file: File): string | null {
  if (!(IMAGE_LIMITS.types as readonly string[]).includes(file.type))
    return `${file.name} isn't a JPEG, PNG or WebP image.`;
  if (file.size > IMAGE_LIMITS.maxBytes) return `${file.name} is over 5 MB.`;
  return null;
}

/**
 * Up to five proof photos with previews. Each preview is a temporary object URL, released when the photo is
 * removed, when the picker is cleared and on unmount.
 */
export function usePhotoPicker() {
  const [photos, setPhotos] = useState<PickedPhoto[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const urls = useRef(new Set<string>());

  useEffect(() => {
    const live = urls.current;
    return () => live.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  function release(photo: PickedPhoto) {
    URL.revokeObjectURL(photo.preview);
    urls.current.delete(photo.preview);
  }

  function add(files: FileList | File[] | null) {
    if (!files) return;
    const chosen = Array.from(files);
    const issues: string[] = [];
    const accepted: PickedPhoto[] = [];
    const room = PROOF_LIMITS.maxPhotos - photos.length;
    for (const file of chosen) {
      const issue = problemWith(file);
      if (issue) issues.push(issue);
      else if (accepted.length < room) {
        const preview = URL.createObjectURL(file);
        urls.current.add(preview);
        accepted.push({ id: preview, file, preview });
      }
    }
    if (chosen.length - issues.length > room)
      issues.push(`Up to ${PROOF_LIMITS.maxPhotos} photos.`);
    setProblem(issues[0] ?? null);
    if (accepted.length) setPhotos((current) => [...current, ...accepted]);
  }

  function remove(id: string) {
    const photo = photos.find((p) => p.id === id);
    if (photo) release(photo);
    setPhotos((current) => current.filter((p) => p.id !== id));
    setProblem(null);
  }

  function clear() {
    photos.forEach(release);
    setPhotos([]);
    setProblem(null);
  }

  return {
    photos,
    problem,
    add,
    remove,
    clear,
    full: photos.length >= PROOF_LIMITS.maxPhotos,
  };
}
