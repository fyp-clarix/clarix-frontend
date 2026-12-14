import { EventCover } from "@/components/display/event-cover";
import type { OrganizationParticipation } from "@/lib/api";
import { ArrowRightIcon } from "lucide-react";
import Link from "next/link";

const SHOWN = 3;

/** The events the organization takes part in, as cover tiles; the rest are on the Events page. */
export function EventsPreview({
  orgId,
  participations,
}: {
  orgId: string;
  participations: OrganizationParticipation[];
}) {
  const active = participations.filter((p) => p.status === "ACTIVE");
  const base = `/organizations/${orgId}/workspace/events`;

  return (
    <section aria-labelledby="dash-events" className="grid gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2
          id="dash-events"
          className="font-heading text-xl leading-none font-extrabold uppercase"
        >
          Your events
        </h2>
        <Link
          href={base}
          className="inline-flex items-center gap-1 text-[13px] font-medium text-primary underline-offset-2 hover:underline"
        >
          All events <ArrowRightIcon className="size-3.5" aria-hidden="true" />
        </Link>
      </div>
      {active.length === 0 ? (
        <p className="rounded-md border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
          Your organization isn&apos;t taking part in an event yet.
        </p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {active.slice(0, SHOWN).map((p) => (
            <li key={p.id}>
              <Link
                href={`${base}/${p.event.id}`}
                className="group grid overflow-hidden rounded-md border border-border bg-card transition-colors hover:border-foreground/40"
              >
                <EventCover
                  url={p.event.coverUrl}
                  title={p.event.title}
                  className="aspect-[16/7]"
                />
                <span className="grid gap-0.5 p-3">
                  <span className="truncate font-heading text-lg leading-tight font-extrabold uppercase group-hover:underline">
                    {p.event.title}
                  </span>
                  <span className="font-mono text-[10.5px] tracking-[0.12em] text-muted-foreground uppercase">
                    {p.role === "LEAD" ? "Lead" : "Taking part"}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
