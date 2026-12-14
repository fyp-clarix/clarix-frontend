import { CategoryChip, lookFor } from "@/components/display/category-chip";
import { EntityAvatar } from "@/components/display/entity-avatar";
import { EventCover } from "@/components/display/event-cover";
import { EVENT_STATUS } from "@/features/event/constants";
import type { PublicEventSummary } from "@/lib/api";
import { plural } from "@/lib/quantity";
import { MapPinIcon } from "lucide-react";
import Link from "next/link";
import { areaLabel } from "../lib/event-colors";
import { NeedBar } from "./need-bar";

const onImage = "rounded-sm bg-black/55 text-white/90 backdrop-blur-sm";

/** A browse-grid card: the cover carries the status; the body has title, place, lead, needs and progress. */
export function EventCard({ event }: { event: PublicEventSummary }) {
  const shown = event.neededCategories.slice(0, 4);
  const more = event.neededCategories.length - shown.length;

  return (
    <Link
      href={`/events/${event.id}`}
      className="group grid grid-cols-1 overflow-hidden rounded-sm border border-border bg-card transition-colors hover:border-foreground/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <div className="relative">
        <EventCover
          url={event.coverUrl}
          title={event.title}
          className="aspect-[16/8]"
        />
        <span
          className={`${onImage} absolute top-2.5 left-2.5 inline-flex items-center gap-1.5 px-2 py-0.5 font-mono text-[11px] tracking-[0.08em] uppercase`}
        >
          <span
            className={`size-1.5 rounded-full ${EVENT_STATUS[event.status].dot}`}
            aria-hidden="true"
          />
          {EVENT_STATUS[event.status].label}
        </span>
      </div>
      <div className="grid grid-cols-1 content-start gap-3 p-4">
        <div className="grid gap-1.5">
          <h3 className="font-heading text-2xl leading-none text-balance font-extrabold text-foreground uppercase">
            {event.title}
          </h3>
          {/* Always the line under the title, so every card puts the place in the same spot. */}
          <p className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
            <MapPinIcon className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{areaLabel(event.areas)}</span>
          </p>
        </div>
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          {event.leadOrganization && (
            <EntityAvatar
              url={event.leadOrganization.logoUrl}
              id={event.leadOrganization.id}
              name={event.leadOrganization.name}
              size={20}
              kind="organization"
            />
          )}
          <span className="min-w-0 flex-1 truncate">
            {event.leadOrganization?.name ?? "Lead to be confirmed"}
          </span>
          <span className="shrink-0 font-mono text-xs tabular-nums">
            {plural(event.requestCount, "request")}
          </span>
        </p>
        {shown.length > 0 && (
          <div
            className="flex flex-wrap items-center gap-1.5"
            aria-label={`Still needs: ${event.neededCategories.map((code) => lookFor(code).label).join(", ")}`}
          >
            {shown.map((code) => (
              <CategoryChip key={code} code={code} size="sm" />
            ))}
            {more > 0 && (
              <span className="pl-0.5 font-mono text-[11px] text-muted-foreground">
                +{more}
              </span>
            )}
          </div>
        )}
        <NeedBar counts={event.itemCounts} />
      </div>
    </Link>
  );
}
