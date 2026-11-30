"use client";

import { categoryColor, lookFor } from "@/components/display/category-chip";
import { Pager } from "@/components/table/pager";
import { Skeleton } from "@/components/ui/skeleton";
import { EVENT_STATUS } from "@/features/event/constants";
import { useCategories, usePublicEvents } from "@/features/request/queries";
import type { PublicEventStatus } from "@/lib/api";
import { cn } from "@/lib/utils";
import { ArrowRightIcon, SearchIcon, SearchXIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { sectionTitle } from "../lib/event-colors";
import { EventCard } from "./event-card";

const GRID_SIZE = 9;
const FULL_SIZE = 12;
const TABS: PublicEventStatus[] = ["ACTIVE", "PAUSED_AWAITING_LEAD", "RECOVERY", "CLOSED"];

/**
 * Status tabs, what-is-needed chips and search over event cards. On home it shows the first nine and links to
 * /events; with `full` it is the /events page itself, paged.
 */
export function BrowseEvents({ full = false }: { full?: boolean }) {
  const [status, setStatus] = useState<PublicEventStatus>("ACTIVE");
  const [categories, setCategories] = useState<string[]>([]);
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);

  // Search after a short pause in typing, not on every key.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQ(text.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [text]);

  const events = usePublicEvents({ page: full ? page : 1, pageSize: full ? FULL_SIZE : GRID_SIZE, status, categories, q });
  const categoryList = useCategories();
  const counts = events.data?.statusCounts;
  // A paused tab only appears while some event is paused.
  const tabs = TABS.filter((tab) => tab !== "PAUSED_AWAITING_LEAD" || (counts?.[tab] ?? 0) > 0);
  const toggle = (code: string) => {
    setCategories((list) => (list.includes(code) ? list.filter((c) => c !== code) : [...list, code]));
    setPage(1);
  };
  const filtered = categories.length > 0 || q !== "";

  return (
    <section id="browse" aria-labelledby="home-browse" className="grid scroll-mt-24 gap-4">
      {full ? (
        <div>
          <h1 id="home-browse" className="font-heading text-6xl leading-[0.9] font-extrabold text-foreground uppercase">Events</h1>
          <p className="mt-2 max-w-prose text-sm text-muted-foreground">Every relief operation that has its lead organization, with where it is and what it still needs.</p>
        </div>
      ) : (
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
          <div>
            <h2 id="home-browse" className={sectionTitle}>Browse events</h2>
            <p className="mt-1.5 text-sm text-muted-foreground">Every relief operation that has its lead organization.</p>
          </div>
          <Link href="/events" className="inline-flex items-center gap-1 text-sm text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground">
            View all events <ArrowRightIcon className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <div role="tablist" aria-label="Event status" className="flex max-w-full gap-0.5 overflow-x-auto border-b border-border">
          {tabs.map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={status === tab}
              onClick={() => {
                setStatus(tab);
                setPage(1);
              }}
              className={cn(
                "-mb-px inline-flex items-baseline gap-1.5 border-b-2 px-3 py-2 text-sm whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
                status === tab ? "border-foreground font-semibold text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {EVENT_STATUS[tab].label}
              <span className="font-mono text-[11px] text-muted-foreground tabular-nums">{counts?.[tab] ?? "–"}</span>
            </button>
          ))}
        </div>
        <label className="flex min-w-48 flex-1 items-center gap-2 rounded-sm border border-input bg-card px-2.5 py-1.5 text-muted-foreground focus-within:outline-2 focus-within:outline-ring sm:ml-auto sm:max-w-80">
          <SearchIcon className="size-4 shrink-0" aria-hidden="true" />
          <input
            type="search"
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="Search events or organizations"
            aria-label="Search events"
            className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
          />
        </label>
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-1" role="group" aria-label="Filter by what is needed">
        {(categoryList.data ?? []).map((category) => {
          const { icon: Icon, service } = lookFor(category.code);
          const on = categories.includes(category.code);
          return (
            <button
              key={category.id}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(category.code)}
              style={categoryColor(category.code)}
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-full border py-0.5 pr-3 pl-0.5 text-[13px] whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                on ? "border-(--c) bg-[color-mix(in_srgb,var(--c)_14%,var(--card))]" : "border-border bg-card hover:border-foreground/40",
              )}
            >
              <span className={cn("grid size-6 place-items-center rounded-full [&_svg]:size-3.5", service ? "border border-(--c)" : "bg-[color-mix(in_srgb,var(--c)_28%,var(--card))]")}>
                <Icon aria-hidden="true" />
              </span>
              {category.name}
            </button>
          );
        })}
      </div>

      {events.isLoading ? (
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-80 rounded-sm" />
          ))}
        </div>
      ) : events.isError ? (
        <p className="rounded-sm border border-border bg-card px-4 py-5 text-sm text-muted-foreground">
          Couldn&apos;t load events.{" "}
          <button type="button" className="text-foreground underline underline-offset-4" onClick={() => events.refetch()}>
            Retry
          </button>
        </p>
      ) : !events.data?.items.length ? (
        <div className="grid justify-items-center gap-2 rounded-sm border border-dashed border-border px-5 py-10 text-center text-sm text-muted-foreground">
          <SearchXIcon className="size-6" aria-hidden="true" />
          <p className="font-medium text-foreground">{filtered ? "No events match" : `No ${EVENT_STATUS[status].label.toLowerCase()} events`}</p>
          {filtered ? (
            <button
              type="button"
              className="text-foreground underline underline-offset-4"
              onClick={() => {
                setCategories([]);
                setText("");
              }}
            >
              Clear filters
            </button>
          ) : (
            <p>Events appear here once they have a lead organization.</p>
          )}
        </div>
      ) : (
        <ul className={cn("grid gap-3.5 transition-opacity sm:grid-cols-2 lg:grid-cols-3", events.isPlaceholderData && "opacity-60")} aria-busy={events.isPlaceholderData}>
          {events.data.items.map((event) => (
            <li key={event.id} className="grid">
              <EventCard event={event} />
            </li>
          ))}
        </ul>
      )}
      {full && events.data && <Pager page={page} pageSize={FULL_SIZE} total={events.data.total} onPage={setPage} />}
    </section>
  );
}
