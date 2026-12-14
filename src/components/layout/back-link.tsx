"use client";

import { cn } from "@/lib/utils";
import { ArrowLeftIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { MouseEvent } from "react";

type BackLinkProps = {
  /** Where to go when there is no earlier Clarix page in this tab, e.g. the visitor arrived from a bookmark. */
  fallback?: string;
  label?: string;
  className?: string;
};

// The Navigation API lists only same-origin history entries, so canGoBack means the previous page is Clarix.
// Not yet in TypeScript's DOM types; browsers without it use the fallback link.
function canGoBackInApp() {
  const nav = (window as { navigation?: { canGoBack?: boolean } }).navigation;
  return nav?.canGoBack === true;
}

/** "← Back" to the previous Clarix page, or to fallback. A real link, so it also works before hydration and in a new tab. */
export function BackLink({
  fallback = "/",
  label = "Back",
  className,
}: BackLinkProps) {
  const router = useRouter();

  function onClick(event: MouseEvent<HTMLAnchorElement>) {
    // Leave modified clicks (new tab or window) to the browser
    if (
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    if (!canGoBackInApp()) return;
    event.preventDefault();
    router.back();
  }

  return (
    <Link
      href={fallback}
      onClick={onClick}
      className={cn(
        "group inline-flex items-center gap-2 py-2 font-mono text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase no-underline transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-ring",
        className,
      )}
    >
      <ArrowLeftIcon
        className="size-3.5 transition-transform group-hover:-translate-x-0.5 motion-reduce:transition-none"
        aria-hidden="true"
      />
      {label}
    </Link>
  );
}
