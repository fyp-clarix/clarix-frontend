"use client";

import { setPagePart, type PagePart } from "@/lib/page-context";
import { useEffect, useState } from "react";

/**
 * Tells the copilot what this page or part of it shows (ids and titles), while it is on screen. Pass null while the
 * data is loading. Leaving the page removes it.
 */
export function usePageContext(part: PagePart | null) {
  const [key] = useState(() => Symbol("page-part"));
  const serialized = part ? JSON.stringify(part) : null;
  useEffect(() => {
    setPagePart(key, serialized ? (JSON.parse(serialized) as PagePart) : null);
  }, [key, serialized]);
  useEffect(() => () => setPagePart(key, null), [key]);
}
