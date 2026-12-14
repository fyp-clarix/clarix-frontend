"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ApiError, errorMessage, type Mission } from "@/lib/api";
import { formatQuantity } from "@/lib/quantity";
import {
  EyeIcon,
  ImageUpIcon,
  Loader2Icon,
  PlusIcon,
  XIcon,
} from "lucide-react";
import Image from "next/image";
import { useId, useRef, useState } from "react";
import { toast } from "sonner";
import { PROOF_LABEL, PROOF_LIMITS } from "../../constants";
import { usePhotoPicker } from "../../hooks/use-photo-picker";
import { unitLabel } from "../../lib/units";
import { useCompleteMission } from "../../queries/missions";

type CompleteMissionDialogProps = {
  mission: Mission;
  open: boolean;
  onClose: () => void;
};

/** An accepted volunteer completes the whole portion with 1–5 photos. There is no partial completion. */
export function CompleteMissionDialog({
  mission,
  open,
  onClose,
}: CompleteMissionDialogProps) {
  const inputId = useId();
  const input = useRef<HTMLInputElement>(null);
  const picker = usePhotoPicker();
  const complete = useCompleteMission(mission.id);
  const [refusal, setRefusal] = useState<string | null>(null);
  const pending = complete.isPending;
  const quantity = mission.commitment.acceptedQuantity;

  function close() {
    picker.clear();
    setRefusal(null);
    onClose();
  }

  async function submit() {
    setRefusal(null);
    try {
      await complete.mutateAsync(picker.photos.map((p) => p.file));
      toast.success("Marked delivered. Photos attached.");
      close();
    } catch (error) {
      if (error instanceof ApiError && [400, 409, 413].includes(error.status))
        setRefusal(errorMessage(error, "Couldn't complete the mission."));
      else
        toast.error(
          errorMessage(error, "Couldn't complete the mission. Try again."),
        );
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !pending && close()}>
      <DialogContent className="rounded-sm sm:max-w-lg" showCloseButton={false}>
        <DialogHeader>
          <DialogTitle className="font-heading text-2xl leading-tight font-extrabold uppercase">
            Mark delivered
          </DialogTitle>
          <DialogDescription>
            This completes the whole portion: {formatQuantity(quantity)}{" "}
            {unitLabel(mission.item.unit, quantity)} of{" "}
            {mission.item.description}. Add {PROOF_LIMITS.minPhotos} to{" "}
            {PROOF_LIMITS.maxPhotos} photos of the delivery.
          </DialogDescription>
        </DialogHeader>

        <input
          ref={input}
          id={inputId}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          className="sr-only"
          onChange={(event) => {
            picker.add(event.target.files);
            event.target.value = "";
          }}
        />

        {picker.photos.length === 0 ? (
          <label
            htmlFor={inputId}
            className="grid cursor-pointer justify-items-center gap-1.5 rounded-sm border-[1.5px] border-dashed border-border bg-background px-4 py-8 text-center text-sm text-muted-foreground hover:border-foreground/40"
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              picker.add(event.dataTransfer.files);
            }}
          >
            <ImageUpIcon
              className="size-6 text-foreground"
              aria-hidden="true"
            />
            <span>
              <b className="font-medium text-foreground">Choose photos</b> or
              drop them here
            </span>
            <span className="text-xs">JPEG, PNG or WebP · up to 5 MB each</span>
          </label>
        ) : (
          <div className="grid gap-2">
            <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
              {picker.photos.map((photo, i) => (
                <li
                  key={photo.id}
                  className="relative aspect-square overflow-hidden rounded-sm bg-muted"
                >
                  <Image
                    src={photo.preview}
                    alt={`Photo ${i + 1}`}
                    fill
                    unoptimized
                    className="object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => picker.remove(photo.id)}
                    disabled={pending}
                    aria-label={`Remove photo ${i + 1}`}
                    className="absolute top-1 right-1 grid size-6 place-items-center rounded-full bg-black/65 text-white focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    <XIcon className="size-3.5" aria-hidden="true" />
                  </button>
                </li>
              ))}
              {!picker.full && (
                <li>
                  <label
                    htmlFor={inputId}
                    className="grid aspect-square cursor-pointer place-items-center rounded-sm border-[1.5px] border-dashed border-border text-muted-foreground hover:border-foreground/40"
                  >
                    <PlusIcon className="size-5" aria-hidden="true" />
                    <span className="sr-only">Add a photo</span>
                  </label>
                </li>
              )}
            </ul>
            <span className="font-mono text-xs text-muted-foreground tabular-nums">
              {picker.photos.length} of {PROOF_LIMITS.maxPhotos} photos
            </span>
          </div>
        )}

        {picker.problem && (
          <p className="text-sm text-destructive" role="alert">
            {picker.problem}
          </p>
        )}

        <p className="flex gap-2 border-l-2 border-primary bg-primary/5 px-3 py-2.5 text-xs text-muted-foreground">
          <EyeIcon
            className="mt-0.5 size-3.5 shrink-0 text-primary"
            aria-hidden="true"
          />
          The requester, {mission.contributor.name} and the accepted volunteers
          will see these photos. The public sees only that proof is attached.
          It&apos;s labelled {PROOF_LABEL}.
        </p>

        {refusal && (
          <p className="text-sm text-destructive" role="alert">
            {refusal}
          </p>
        )}

        <DialogFooter className="rounded-b-sm">
          <Button
            type="button"
            variant="outline"
            className="rounded-sm"
            disabled={pending}
            onClick={close}
          >
            Cancel
          </Button>
          <Button
            type="button"
            className="rounded-sm"
            disabled={pending || picker.photos.length < PROOF_LIMITS.minPhotos}
            aria-busy={pending}
            onClick={submit}
          >
            {pending && (
              <Loader2Icon
                className="motion-safe:animate-spin"
                aria-hidden="true"
              />
            )}
            Mark delivered
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
