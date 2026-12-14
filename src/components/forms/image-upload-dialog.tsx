"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { errorMessage, IMAGE_LIMITS } from "@/lib/api";
import { cn } from "@/lib/utils";
import { ImageUpIcon, Loader2Icon } from "lucide-react";
import Image from "next/image";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";

const FRAME = {
  round: "aspect-square w-40 rounded-full",
  square: "aspect-square w-40 rounded-sm",
  wide: "aspect-video w-full rounded-sm",
} as const;

type ImageUploadDialogProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  /** The picture now in use, if any. */
  currentUrl: string | null;
  /** Shown when there is no picture yet: the placeholder the page draws instead. */
  placeholder: ReactNode;
  /** How the server crops it: round and square are 1:1, wide is 16:9. */
  frame?: keyof typeof FRAME;
  onUpload: (file: File) => Promise<void>;
  /** Omit when removing isn't offered. */
  onRemove?: () => Promise<void>;
};

/** What the browser can check before uploading. The server checks again, by the file's bytes. */
export function imageProblem(file: File): string | null {
  if (!(IMAGE_LIMITS.types as readonly string[]).includes(file.type)) return "Choose a JPEG, PNG or WebP image.";
  if (file.size > IMAGE_LIMITS.maxBytes) return "Choose an image of 5 MB or less.";
  return null;
}

/**
 * Chooses, previews and uploads one picture, or removes the current one. No cropping here: the server
 * crops to the frame shown, turns the photo upright and strips its metadata (including GPS location).
 */
export function ImageUploadDialog({ open, onClose, title, description, currentUrl, placeholder, frame = "square", onUpload, onRemove }: ImageUploadDialogProps) {
  const inputId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, setPending] = useState<"upload" | "remove" | null>(null);

  // The preview is a temporary object URL: released when replaced, on close and on unmount.
  const previewRef = useRef<string | null>(null);
  useEffect(() => () => {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
  }, []);

  function showPreview(next: File | null) {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = next ? URL.createObjectURL(next) : null;
    setPreview(previewRef.current);
    setFile(next);
  }

  // Closing clears the choice, so the dialog opens fresh next time.
  function close() {
    showPreview(null);
    setProblem(null);
    onClose();
  }

  function choose(chosen: File | undefined) {
    if (!chosen) return;
    const issue = imageProblem(chosen);
    setProblem(issue);
    showPreview(issue ? null : chosen);
  }

  async function run(kind: "upload" | "remove") {
    setPending(kind);
    try {
      if (kind === "upload" && file) await onUpload(file);
      if (kind === "remove") await onRemove?.();
      toast.success(kind === "upload" ? "Picture saved" : "Picture removed");
      close();
    } catch (error) {
      setProblem(errorMessage(error, kind === "upload" ? "Couldn't save the picture. Try again." : "Couldn't remove the picture. Try again."));
    } finally {
      setPending(null);
    }
  }

  const shown = preview ?? currentUrl;

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !pending && close()}>
      <DialogContent className="rounded-sm sm:max-w-md" showCloseButton={false}>
        <DialogHeader>
          <DialogTitle className="font-heading text-2xl leading-tight font-extrabold uppercase">{title}</DialogTitle>
          <DialogDescription>{description ?? "JPEG, PNG or WebP, up to 5 MB. Avoid photos that show people or personal details."}</DialogDescription>
        </DialogHeader>

        <div className="grid justify-items-center gap-4">
          <div className={cn("relative overflow-hidden border border-border bg-muted", FRAME[frame])}>
            {shown ? <Image src={shown} alt="" fill unoptimized className="object-cover" /> : <div className="grid size-full place-items-center">{placeholder}</div>}
          </div>

          <input
            ref={input}
            id={inputId}
            type="file"
            accept={IMAGE_LIMITS.types.join(",")}
            className="sr-only"
            onChange={(e) => {
              choose(e.target.files?.[0]);
              e.target.value = ""; // so choosing the same file again still fires
            }}
          />
          <Button type="button" variant="outline" className="rounded-sm" disabled={pending !== null} onClick={() => input.current?.click()}>
            <ImageUpIcon aria-hidden="true" />
            {file ? "Choose another" : "Choose an image"}
          </Button>
          {file && <p className="max-w-full truncate font-mono text-xs text-muted-foreground">{file.name}</p>}
          {problem && (
            <p role="alert" className="text-sm text-destructive">
              {problem}
            </p>
          )}
        </div>

        <DialogFooter className="rounded-b-sm sm:justify-between">
          {onRemove && currentUrl && !file ? (
            <Button type="button" variant="ghost" className="rounded-sm text-destructive hover:bg-destructive/10 hover:text-destructive" disabled={pending !== null} onClick={() => run("remove")}>
              {pending === "remove" && <Loader2Icon className="motion-safe:animate-spin" aria-hidden="true" />}
              Remove picture
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button type="button" variant="outline" className="rounded-sm" disabled={pending !== null} onClick={close}>
              Cancel
            </Button>
            <Button type="button" className="rounded-sm" disabled={!file || pending !== null} aria-busy={pending === "upload"} onClick={() => run("upload")}>
              {pending === "upload" && <Loader2Icon className="motion-safe:animate-spin" aria-hidden="true" />}
              Save picture
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
