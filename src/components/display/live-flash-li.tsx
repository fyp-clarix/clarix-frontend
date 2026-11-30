"use client";

import { useLiveFlash } from "@/hooks/use-live-flash";
import { cn } from "@/lib/utils";
import type { ComponentProps } from "react";

/** A list row that briefly tints when `value` changes, for rows in a .map() where a hook can't be called. */
export function LiveFlashLi({ value, className, ...props }: ComponentProps<"li"> & { value: string }) {
  return <li className={cn(className, useLiveFlash(value))} {...props} />;
}
