"use client";

import { registerForm, type FormHandle } from "@/lib/copilot-screen";
import { useEffect, useRef } from "react";
import { usePageContext } from "./use-page-context";

/**
 * Lets Sirius see that a work form is on screen and offer to fill it. Publishes the form's name, its field names and
 * which are filled (never the values), and registers how to read and fill it for when the user accepts. Pass
 * `enabled: false` while the form is not shown (a closed dialog).
 */
export function useCopilotForm({
  name,
  fields,
  filled,
  handle,
  dialog,
  enabled = true,
}: {
  name: string;
  fields: string[];
  filled: string[];
  handle: FormHandle;
  /** The dialog the form sits in, if any. */
  dialog?: string;
  enabled?: boolean;
}) {
  usePageContext(
    enabled
      ? {
          level: 9,
          form: { name, fields, filled },
          ...(dialog ? { dialog } : {}),
        }
      : null,
  );
  // The latest closures, without re-registering on every render.
  const latest = useRef(handle);
  useEffect(() => {
    latest.current = handle;
  });
  useEffect(() => {
    if (!enabled) return;
    return registerForm(name, {
      values: () => latest.current.values(),
      apply: (values) => latest.current.apply(values),
    });
  }, [name, enabled]);
}
