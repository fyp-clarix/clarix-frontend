"use client";

import { BrowseEvents } from "@/features/home/components/browse-events";

/** /events: every public event as a card grid with status tabs, what-is-needed filters, search and paging. */
export function PublicEventsView() {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-5 pt-26 pb-16">
      <BrowseEvents full />
    </main>
  );
}
