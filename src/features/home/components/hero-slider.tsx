"use client";

import { OrgLink } from "@/components/display/org-link";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { EntityAvatar } from "@/components/display/entity-avatar";
import { EventCover } from "@/components/display/event-cover";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EVENT_STATUS } from "@/features/event/constants";
import type { FeaturedEvents } from "@/lib/api";
import { cn } from "@/lib/utils";
import {
  CalendarRangeIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from "lucide-react";
import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { NeedBar } from "./need-bar";

const SLIDE_MS = 6000;

type HeroSliderProps = {
  data: FeaturedEvents | undefined;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
};

/**
 * The home hero: up to five featured events, one at a time. Kept clean on purpose: status, title, lead and a thin
 * need bar; the whole slide opens the event. Autoplay pauses on hover, keyboard focus and reduced motion; arrows and swipes move it.
 */
export function HeroSlider({
  data,
  isLoading,
  isError,
  onRetry,
}: HeroSliderProps) {
  const events = data?.items ?? [];
  const [index, setIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const reduced = useReducedMotion();
  const swipeX = useRef<number | null>(null);
  // A swipe ends on the slide's link: that click must not open the event.
  const swiped = useRef(false);

  const count = events.length;
  const current = count ? index % count : 0;
  const paused = hovered || focused || reduced || count < 2;
  const go = (next: number) => setIndex(((next % count) + count) % count);

  useEffect(() => {
    if (paused) return;
    const timer = window.setTimeout(
      () => setIndex((i) => (i + 1) % count),
      SLIDE_MS,
    );
    return () => window.clearTimeout(timer);
  }, [paused, current, count]);

  if (isLoading)
    return (
      <Skeleton
        className="h-[26rem] w-full rounded-sm sm:h-[28rem]"
        aria-busy="true"
      />
    );

  if (isError) {
    return (
      <div className="grid h-60 place-items-center rounded-sm border border-border bg-card text-center">
        <div className="grid justify-items-center gap-3">
          <p className="text-sm text-muted-foreground">
            Couldn&apos;t load featured events.
          </p>
          <button
            type="button"
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "rounded-sm",
            )}
            onClick={onRetry}
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (!count) {
    return (
      <div className="grid h-60 place-items-center rounded-sm border border-dashed border-border px-5 text-center">
        <div className="grid justify-items-center gap-2 text-sm text-muted-foreground">
          <CalendarRangeIcon className="size-7" aria-hidden="true" />
          <p className="font-medium text-foreground">
            No events are running right now
          </p>
          <p className="max-w-sm">
            When an administrator opens an event and a lead organization accepts
            it, it shows here.
          </p>
        </div>
      </div>
    );
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      go(current + (event.key === "ArrowRight" ? 1 : -1));
    }
  };
  const onPointerDown = (event: PointerEvent) => {
    swiped.current = false;
    if (event.pointerType !== "mouse") swipeX.current = event.clientX;
  };
  const onPointerUp = (event: PointerEvent) => {
    if (swipeX.current === null) return;
    const dx = event.clientX - swipeX.current;
    swipeX.current = null;
    if (Math.abs(dx) > 40) {
      swiped.current = true;
      go(current + (dx < 0 ? 1 : -1));
    }
  };

  return (
    <section
      aria-roledescription="carousel"
      aria-label={
        data?.source === "NEWEST" ? "Newest events" : "Featured events"
      }
      className="relative h-[28rem] overflow-hidden rounded-sm bg-black text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:h-[27.5rem]"
      tabIndex={0}
      onKeyDown={onKeyDown}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) =>
        !event.currentTarget.contains(event.relatedTarget) && setFocused(false)
      }
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
    >
      {events.map((event, i) => {
        const on = i === current;
        return (
          <div
            key={event.id}
            role="group"
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${count}`}
            aria-hidden={!on}
            inert={!on}
            className={cn(
              "group/slide absolute inset-0 transition-opacity duration-700 motion-reduce:transition-none",
              on ? "opacity-100" : "opacity-0",
            )}
          >
            <EventCover
              url={event.coverUrl}
              title={event.title}
              className="absolute inset-0 aspect-auto h-full transition-transform duration-700 ease-out group-hover/slide:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover/slide:scale-100"
              priority={i === 0}
            />
            <div className="absolute inset-0 bg-linear-to-t from-black/90 via-black/55 to-black/10 sm:bg-linear-to-r sm:from-black/85 sm:via-black/45 sm:to-transparent" />
            {/* The slide itself is the way in; only the lead's own link sits above it. */}
            <Link
              href={`/events/${event.id}`}
              aria-label={`View event: ${event.title}`}
              onClick={(e) => swiped.current && e.preventDefault()}
              className="absolute inset-0 focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white"
            />
            <div className="pointer-events-none absolute inset-x-5 bottom-16 grid max-w-xl gap-3.5 sm:inset-x-10 sm:bottom-14">
              <span className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-2 rounded-full bg-[#f3d9a4] px-3 py-0.5 font-mono text-[11px] font-semibold tracking-[0.12em] text-[#1a2026] uppercase">
                  <span className="relative flex size-2" aria-hidden="true">
                    <span className="absolute inline-flex size-full rounded-full bg-[#9a4638] opacity-70 motion-safe:animate-ping" />
                    <span className="relative inline-flex size-2 rounded-full bg-[#9a4638]" />
                  </span>
                  Needs help now
                </span>
                <span className="inline-flex w-max items-center gap-1.5 rounded-full border border-white/50 px-2.5 py-0.5 font-mono text-[11px] tracking-[0.08em] uppercase">
                  <span
                    className={`size-1.5 rounded-full ${EVENT_STATUS[event.status].dot}`}
                    aria-hidden="true"
                  />
                  {EVENT_STATUS[event.status].label}
                </span>
              </span>
              <h2 className="font-heading text-5xl leading-[0.92] font-extrabold text-balance uppercase sm:text-6xl">
                {event.title}
              </h2>
              {event.leadOrganization && (
                <p className="flex items-center gap-2 text-sm text-white/80">
                  <OrgLink
                    id={event.leadOrganization.id}
                    className="pointer-events-auto"
                  >
                    <EntityAvatar
                      url={event.leadOrganization.logoUrl}
                      id={event.leadOrganization.id}
                      name={event.leadOrganization.name}
                      size={22}
                      kind="organization"
                    />
                    Led by {event.leadOrganization.name}
                  </OrgLink>
                </p>
              )}
              {event.description && (
                <p className="line-clamp-2 max-w-[46ch] text-sm text-white/80 max-sm:hidden">
                  {event.description}
                </p>
              )}
              <NeedBar
                counts={event.itemCounts}
                onImage
                hero
                className="max-w-md"
              />
            </div>
          </div>
        );
      })}

      {count > 1 && (
        <>
          <div
            className="absolute bottom-6 left-5 flex gap-1.5 sm:left-10"
            role="group"
            aria-label="Choose an event"
          >
            {events.map((event, i) => (
              <button
                key={event.id}
                type="button"
                aria-label={`Show ${event.title}`}
                aria-current={i === current}
                onClick={() => go(i)}
                className="relative h-1 w-6 overflow-hidden rounded-full bg-white/30 sm:w-9"
              >
                <span
                  key={i === current ? `run-${current}-${paused}` : "idle"}
                  className={cn(
                    "absolute inset-y-0 left-0 bg-white",
                    i < current && "w-full",
                    i === current &&
                      (paused
                        ? "w-full"
                        : "w-0 animate-[hero-tick_var(--dur)_linear_forwards]"),
                  )}
                  style={{ "--dur": `${SLIDE_MS}ms` } as CSSProperties}
                />
              </button>
            ))}
          </div>
          <div className="absolute right-4 bottom-4 flex gap-2 sm:right-6">
            {[-1, 1].map((step) => (
              <button
                key={step}
                type="button"
                aria-label={step < 0 ? "Previous event" : "Next event"}
                onClick={() => go(current + step)}
                className="grid size-9 place-items-center rounded-full border border-white/35 bg-black/40 transition-colors hover:bg-black/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                {step < 0 ? (
                  <ChevronLeftIcon className="size-4" aria-hidden="true" />
                ) : (
                  <ChevronRightIcon className="size-4" aria-hidden="true" />
                )}
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
