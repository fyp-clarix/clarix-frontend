"use client";

import { registerDialog, type DialogOpener } from "@/lib/copilot-screen";
import { useEffect, useRef } from "react";
import { usePageContext } from "./use-page-context";

/**
 * Names a dialog for Sirius: says when it is open, and lets an accepted nudge open it. `open` is called with whatever
 * the nudge passed along (for example which organization to pick).
 */
export function useCopilotDialog(
  name: string,
  isOpen: boolean,
  open?: DialogOpener,
) {
  usePageContext(isOpen ? { level: 8, dialog: name } : null);
  const latest = useRef(open);
  useEffect(() => {
    latest.current = open;
  });
  const can = open !== undefined;
  useEffect(() => {
    if (!can) return;
    return registerDialog(name, (params) => latest.current?.(params));
  }, [name, can]);
}
