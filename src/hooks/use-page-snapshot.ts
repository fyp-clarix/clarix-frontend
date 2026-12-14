"use client";

import {
  pageSnapshot,
  subscribePageContext,
  type PagePart,
} from "@/lib/page-context";
import { useSyncExternalStore } from "react";

const EMPTY: PagePart = {};

/** What the pages on screen say they show, kept current: for the copilot's "Looking at" line. */
export function usePageSnapshot(): PagePart {
  return useSyncExternalStore(subscribePageContext, pageSnapshot, () => EMPTY);
}
