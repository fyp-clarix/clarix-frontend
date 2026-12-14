"use client";

import { copilotApi, errorMessage, IMAGE_LIMITS } from "@/lib/api";
import { cn } from "@/lib/utils";
import { usePageSnapshot } from "@/hooks/use-page-snapshot";
import {
  ArrowUpIcon,
  EyeIcon,
  ImagePlusIcon,
  LoaderCircleIcon,
  XIcon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

const MAX_FILES = 5;
type Pending = {
  key: string;
  preview: string;
  id: string | null;
  failed: boolean;
};

/**
 * The message box. Picked images upload at once (to the conversation, which is created first if needed) and wait
 * as thumbnails until the message is sent with their ids. A message is still required with images.
 */
export function Composer({
  disabled,
  ensureThread,
  onSend,
}: {
  disabled: boolean;
  ensureThread: () => Promise<string>;
  onSend: (text: string, attachmentIds: string[]) => void;
}) {
  const page = usePageSnapshot();
  // The most specific thing on screen (the last one a page added), and where on the page.
  const focus = page.entities?.at(-1)?.label;
  const looking = [focus, page.view].filter(Boolean).join(" · ") || null;
  const [text, setText] = useState("");
  const [files, setFiles] = useState<Pending[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const previews = useRef(new Set<string>());

  useEffect(() => {
    const urls = previews.current;
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, []);

  const uploading = files.some((f) => !f.id && !f.failed);
  const canSend = !disabled && !uploading && text.trim().length > 0;

  async function pick(list: FileList | null) {
    if (!list) return;
    const room = MAX_FILES - files.length;
    const chosen = Array.from(list).slice(0, Math.max(0, room));
    if (list.length > room)
      toast.error(`Up to ${MAX_FILES} images per message.`);
    for (const file of chosen) {
      if (!(IMAGE_LIMITS.types as readonly string[]).includes(file.type)) {
        toast.error(`${file.name}: JPEG, PNG or WebP only.`);
        continue;
      }
      if (file.size > IMAGE_LIMITS.maxBytes) {
        toast.error(`${file.name} is larger than 5 MB.`);
        continue;
      }
      const key = crypto.randomUUID();
      const preview = URL.createObjectURL(file);
      previews.current.add(preview);
      setFiles((f) => [...f, { key, preview, id: null, failed: false }]);
      try {
        const threadId = await ensureThread();
        const { id } = await copilotApi.uploadAttachment(threadId, file);
        setFiles((f) => f.map((p) => (p.key === key ? { ...p, id } : p)));
      } catch (error) {
        toast.error(errorMessage(error, "That image didn't upload."));
        setFiles((f) =>
          f.map((p) => (p.key === key ? { ...p, failed: true } : p)),
        );
      }
    }
  }

  function send() {
    if (!canSend) return;
    onSend(
      text.trim(),
      files.flatMap((f) => (f.id ? [f.id] : [])),
    );
    setText("");
    setFiles([]);
    area.current?.focus();
  }

  return (
    <div className="grid gap-2 border-t border-border bg-card p-3">
      {/* What goes with the message as context, so the user knows "this" means what they see. */}
      {looking && (
        <p
          className="flex min-w-0 items-center gap-1.5 text-[11px] text-muted-foreground"
          title="Sent with your message so the desk knows what you mean by “this”"
        >
          <EyeIcon className="size-3 shrink-0" aria-hidden="true" />
          <span className="truncate">Looking at {looking}</span>
        </p>
      )}
      {files.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Images to send">
          {files.map((f) => (
            <li
              key={f.key}
              className="relative size-14 overflow-hidden rounded-sm border border-border"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- a local object URL */}
              <img
                src={f.preview}
                alt=""
                className={cn(
                  "size-full object-cover",
                  (!f.id || f.failed) && "opacity-50",
                )}
              />
              {!f.id && !f.failed && (
                <LoaderCircleIcon
                  className="absolute inset-0 m-auto size-4 animate-spin"
                  aria-label="Uploading"
                />
              )}
              <button
                type="button"
                aria-label="Remove image"
                onClick={() =>
                  setFiles((all) => all.filter((p) => p.key !== f.key))
                }
                className="absolute top-0.5 right-0.5 grid size-5 place-items-center rounded-full bg-foreground/80 text-background"
              >
                <XIcon className="size-3" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex items-end gap-2 rounded-md border border-border bg-background px-2 py-1.5 focus-within:border-primary/60">
        <button
          type="button"
          aria-label="Attach images"
          disabled={disabled || files.length >= MAX_FILES}
          onClick={() => input.current?.click()}
          className="grid size-8 shrink-0 place-items-center rounded-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-40"
        >
          <ImagePlusIcon className="size-4" aria-hidden="true" />
        </button>
        <input
          ref={input}
          type="file"
          accept={IMAGE_LIMITS.types.join(",")}
          multiple
          hidden
          onChange={(e) => {
            void pick(e.target.files);
            e.target.value = "";
          }}
        />
        <textarea
          ref={area}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (
              e.key === "Enter" &&
              !e.shiftKey &&
              !e.nativeEvent.isComposing
            ) {
              e.preventDefault();
              send();
            }
          }}
          rows={1}
          maxLength={4000}
          placeholder="Ask the desk…"
          aria-label="Message"
          className="field-sizing-content max-h-32 min-h-8 flex-1 resize-none bg-transparent py-1.5 text-[14px] outline-none placeholder:text-muted-foreground"
        />
        <button
          type="button"
          aria-label="Send"
          disabled={!canSend}
          onClick={send}
          className="grid size-8 shrink-0 place-items-center rounded-sm bg-primary text-primary-foreground transition-opacity disabled:opacity-35"
        >
          <ArrowUpIcon className="size-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
