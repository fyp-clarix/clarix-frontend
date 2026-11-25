import type { Mission } from "@/lib/api";
import { dateFormat } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Created → In progress → Completed or Cancelled. A cancelled mission that never started skips In progress. */
export function MissionTimeline({ mission }: { mission: Mission }) {
  const started = mission.volunteers.some((v) => v.acceptedAt !== null);
  const cancelled = mission.status === "CANCELLED";
  const reached = mission.status === "CREATED" ? 0 : mission.status === "IN_PROGRESS" ? 1 : 2;
  const firstAccepted = mission.volunteers
    .map((v) => v.acceptedAt)
    .filter((at): at is string => at !== null)
    .sort()[0];
  const end = cancelled ? mission.commitment.cancelledAt : mission.completedAt;

  const steps = [
    { label: "Created", note: dateFormat.format(new Date(mission.createdAt)) },
    { label: "In progress", note: firstAccepted ? `First volunteer accepted ${dateFormat.format(new Date(firstAccepted))}` : cancelled ? "Not started" : "When a volunteer accepts" },
    { label: cancelled ? "Cancelled" : "Completed", note: end ? dateFormat.format(new Date(end)) : "With photos" },
  ];

  return (
    <ol className="grid grid-cols-3" aria-label="Mission progress">
      {steps.map((step, i) => {
        // In progress counts as reached only if a volunteer ever accepted; a mission cancelled before that skips it.
        const on = i === 0 || (i === 1 ? started || mission.status === "IN_PROGRESS" || mission.status === "COMPLETED" : reached === 2);
        const tone = i === 2 && cancelled ? "destructive" : "chart-2";
        return (
          <li key={step.label} className="relative grid gap-0.5 pt-5 text-sm" aria-current={i === reached ? "step" : undefined}>
            <span className={cn("absolute top-[5px] right-0 left-0 h-0.5", on ? (tone === "destructive" ? "bg-destructive" : "bg-chart-2") : "bg-border", i === 0 && "left-1.5")} aria-hidden="true" />
            <span
              className={cn(
                "absolute top-0 left-0 size-3 rounded-full border-2",
                on ? (tone === "destructive" ? "border-destructive bg-destructive" : "border-chart-2 bg-chart-2") : "border-border bg-background",
                i === reached && (tone === "destructive" ? "ring-4 ring-destructive/20" : "ring-4 ring-chart-2/20"),
              )}
              aria-hidden="true"
            />
            <span className="font-semibold text-foreground">{step.label}</span>
            <span className="pr-2 text-xs text-muted-foreground">{step.note}</span>
          </li>
        );
      })}
    </ol>
  );
}
