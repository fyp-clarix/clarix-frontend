import { EntityAvatar } from "@/components/display/entity-avatar";
import { OrgLink } from "@/components/display/org-link";
import { Button } from "@/components/ui/button";
import { StatusLabel } from "@/features/event/components/status-label";
import type { Mission, MissionStatus } from "@/lib/api";
import { dateFormat } from "@/lib/format";
import { cn } from "@/lib/utils";
import { CheckIcon, CircleXIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { MISSION_STATUS } from "../../constants";

const STEPS = [
  { label: "Allocated", note: "The owner accepted the allocation" },
  {
    label: "Waiting for volunteers",
    note: "Volunteers are being offered places",
  },
  { label: "On the way", note: "A volunteer accepted; delivery is under way" },
  { label: "Completed", note: "Delivered, with proof attached" },
] as const;
// The step the mission is on now; every step before it is done.
const STEP_OF: Record<Exclude<MissionStatus, "CANCELLED">, number> = {
  CREATED: 1,
  IN_PROGRESS: 2,
  COMPLETED: 4,
};

/**
 * Everything about where a mission stands, in one card: its status, the four steps every mission goes through, who
 * and what it is for, and the one action that ends it.
 */
export function MissionDetailsCard({
  mission,
  onCancel,
}: {
  mission: Mission;
  /** Given only when the viewer may cancel. */
  onCancel?: () => void;
}) {
  const requestHref = `/events/${mission.event.id}?request=${mission.request.id}`;

  return (
    <section
      aria-labelledby="details-heading"
      className="grid overflow-hidden rounded-md border border-border bg-card"
    >
      <div className="flex items-center justify-between gap-3 border-b border-border bg-muted/40 px-4 py-3.5 sm:px-5">
        <h2
          id="details-heading"
          className="font-heading text-xl leading-none font-extrabold text-foreground uppercase"
        >
          Details
        </h2>
        <StatusLabel
          status={MISSION_STATUS[mission.status]}
          className="text-sm font-semibold"
        />
      </div>

      <div className="grid gap-5 px-4 py-4 sm:px-5 sm:py-5">
        {mission.status === "CANCELLED" ? (
          <p
            className="flex items-start gap-2.5 rounded-sm border border-destructive/40 bg-destructive/5 px-3.5 py-3 text-sm"
            role="status"
          >
            <CircleXIcon
              className="mt-0.5 size-4 shrink-0 text-destructive"
              aria-hidden="true"
            />
            <span>
              <b className="font-semibold">
                Cancelled
                {mission.commitment.cancelledAt &&
                  ` ${dateFormat.format(new Date(mission.commitment.cancelledAt))}`}
              </b>
              {mission.commitment.cancellationReason && (
                <> · &ldquo;{mission.commitment.cancellationReason}&rdquo;</>
              )}
            </span>
          </p>
        ) : (
          <Steps at={STEP_OF[mission.status]} />
        )}

        <dl className="grid grid-cols-2 gap-x-4 gap-y-3.5 border-t border-border pt-4">
          <Fact label="Contributor" wide>
            <OrgLink id={mission.contributor.id}>
              <EntityAvatar
                url={mission.contributor.logoUrl}
                id={mission.contributor.id}
                name={mission.contributor.name}
                size={20}
                kind="organization"
              />
              {mission.contributor.name}
            </OrgLink>
          </Fact>
          <Fact label="Event" wide>
            <Link
              href={`/events/${mission.event.id}`}
              className="underline decoration-border underline-offset-4 hover:decoration-foreground"
            >
              {mission.event.title}
            </Link>
          </Fact>
          <Fact label="For request" wide>
            <Link
              href={requestHref}
              className="underline decoration-border underline-offset-4 hover:decoration-foreground"
            >
              {mission.request.title}
            </Link>
          </Fact>
          <Fact label="Started">
            {dateFormat.format(new Date(mission.createdAt))}
          </Fact>
          <Fact label="Completed">
            {mission.completedAt
              ? dateFormat.format(new Date(mission.completedAt))
              : "Not yet"}
          </Fact>
        </dl>

        {onCancel && (
          <Button
            variant="outline"
            className="w-full rounded-sm text-destructive hover:text-destructive"
            onClick={onCancel}
          >
            Cancel mission
          </Button>
        )}
      </div>
    </section>
  );
}

/** The four steps down a line: done ones ticked, the current one filled, with a line saying what it means. */
function Steps({ at }: { at: number }) {
  return (
    <ol aria-label="Mission progress" className="grid">
      {STEPS.map((step, i) => {
        const done = i < at;
        const now = i === at;
        const last = i === STEPS.length - 1;
        return (
          <li
            key={step.label}
            aria-current={now ? "step" : undefined}
            className="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-x-3"
          >
            <span className="grid justify-items-center" aria-hidden="true">
              <span
                className={cn(
                  "grid size-6 place-items-center rounded-full border-2",
                  done
                    ? "border-chart-2 bg-chart-2 text-background"
                    : now
                      ? "border-foreground bg-foreground"
                      : "border-border bg-card",
                )}
              >
                {done ? (
                  <CheckIcon className="size-3.5" strokeWidth={3} />
                ) : (
                  now && (
                    <span className="size-2 rounded-full bg-background motion-safe:animate-pulse" />
                  )
                )}
              </span>
              {!last && (
                <span
                  className={cn(
                    "min-h-4 w-0.5 flex-1",
                    done ? "bg-chart-2" : "bg-border",
                  )}
                />
              )}
            </span>
            <span className={cn("grid gap-0.5", !last && "pb-3.5")}>
              <span
                className={cn(
                  "text-sm leading-6",
                  now
                    ? "font-semibold text-foreground"
                    : done
                      ? "font-medium text-foreground"
                      : "text-muted-foreground",
                )}
              >
                {step.label}
                {done && <span className="sr-only"> (done)</span>}
              </span>
              {now && (
                <span className="text-xs text-muted-foreground">
                  {step.note}
                </span>
              )}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function Fact({
  label: name,
  wide = false,
  children,
}: {
  label: string;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={cn("grid min-w-0 gap-0.5", wide && "col-span-2")}>
      <dt className="text-xs text-muted-foreground">{name}</dt>
      <dd className="min-w-0 text-sm font-medium text-foreground">
        {children}
      </dd>
    </div>
  );
}
