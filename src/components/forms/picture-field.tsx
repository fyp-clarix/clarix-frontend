"use client";

import { imageProblem } from "@/components/forms/image-upload-dialog";
import { Button } from "@/components/ui/button";
import { IMAGE_LIMITS } from "@/lib/api";
import { cn } from "@/lib/utils";
import { ImageIcon, ImageUpIcon, XIcon } from "lucide-react";
import Image from "next/image";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";

type PictureFieldProps = {
  file: File | null;
  onChange: (file: File | null) => void;
  disabled?: boolean;
  label?: string;
  /** Shown under the buttons until a file is chosen. */
  hint?: string;
  /** "wide" previews at 16:9, as for an event cover; "square" by default. */
  frame?: "square" | "wide";
  /** Shown in the preview before a file is chosen, e.g. the default cover. */
  placeholder?: ReactNode;
};

/** An optional picture chosen inside a form: a small preview, choose or clear. It's uploaded after the form saves. */
export function PictureField({
  file,
  onChange,
  disabled,
  label = "Picture (optional)",
  hint = "A rough photo helps people recognise it. JPEG, PNG or WebP up to 5 MB.",
  frame = "square",
  placeholder,
}: PictureFieldProps) {
  const inputId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [problem, setProblem] = useState<string | null>(null);
  // The chosen file's temporary object URL, made when it is chosen and released when replaced or on unmount. It is
  // shown only while the form still holds that file, so a reset form shows no stale picture.
  const [preview, setPreview] = useState<{ file: File; url: string } | null>(null);
  const previewRef = useRef(preview);
  useEffect(() => () => {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current.url);
  }, []);

  function choose(chosen: File | undefined) {
    if (!chosen) return;
    const issue = imageProblem(chosen);
    setProblem(issue);
    if (previewRef.current) URL.revokeObjectURL(previewRef.current.url);
    previewRef.current = issue ? null : { file: chosen, url: URL.createObjectURL(chosen) };
    setPreview(previewRef.current);
    onChange(issue ? null : chosen);
  }
  const shown = preview && preview.file === file ? preview.url : null;

  return (
    <div className="grid gap-2">
      <label htmlFor={inputId} className="text-sm font-medium">
        {label}
      </label>
      <div className="flex items-center gap-3">
        <span
          className={cn(
            "relative grid shrink-0 place-items-center overflow-hidden rounded-sm border border-border bg-muted text-muted-foreground",
            frame === "wide" ? "h-16 w-28" : "size-16",
          )}
        >
          {shown ? <Image src={shown} alt="" fill unoptimized className="object-cover" /> : (placeholder ?? <ImageIcon className="size-5" aria-hidden="true" />)}
        </span>
        <div className="grid min-w-0 gap-1">
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" className="rounded-sm" disabled={disabled} onClick={() => input.current?.click()}>
              <ImageUpIcon aria-hidden="true" />
              {file ? "Choose another" : "Choose a picture"}
            </Button>
            {file && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="rounded-sm"
                disabled={disabled}
                onClick={() => {
                  setProblem(null);
                  onChange(null);
                }}
              >
                <XIcon aria-hidden="true" />
                Clear
              </Button>
            )}
          </div>
          <span className="truncate text-xs text-muted-foreground">{file ? file.name : hint}</span>
        </div>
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
      {problem && (
        <p role="alert" className="text-sm text-destructive">
          {problem}
        </p>
      )}
    </div>
  );
}
