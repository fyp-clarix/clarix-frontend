"use client";

import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import type { MissionCompletion } from "@/lib/api";
import Image from "next/image";
import { useState } from "react";

/**
 * The proof photos, for the viewers allowed to see them. Each URL is a same-origin API path the browser loads with
 * the session cookie, so the images are unoptimized and never prefetched or cached by Next.
 */
export function ProofGallery({
  completion,
}: {
  completion: MissionCompletion;
}) {
  const [open, setOpen] = useState<number | null>(null);
  const photo = open === null ? null : completion.photos[open];

  return (
    <>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-2">
        {completion.photos.map((p, i) => (
          <li key={p.id}>
            <button
              type="button"
              onClick={() => setOpen(i)}
              className="relative block aspect-[4/3] w-full overflow-hidden rounded-sm bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              aria-label={`Open proof photo ${i + 1} of ${completion.photos.length}`}
            >
              <Image
                src={p.url}
                alt=""
                fill
                unoptimized
                sizes="(min-width: 640px) 12rem, 45vw"
                className="object-cover transition-transform hover:scale-[1.02]"
              />
            </button>
          </li>
        ))}
      </ul>
      <Dialog
        open={photo !== null}
        onOpenChange={(next) => !next && setOpen(null)}
      >
        <DialogContent className="max-w-3xl rounded-sm p-2 sm:max-w-3xl">
          <DialogTitle className="sr-only">
            Proof photo {open !== null ? open + 1 : ""}
          </DialogTitle>
          {photo && (
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-sm bg-muted">
              <Image
                src={photo.url}
                alt={`Proof photo ${(open ?? 0) + 1}`}
                fill
                unoptimized
                className="object-contain"
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
