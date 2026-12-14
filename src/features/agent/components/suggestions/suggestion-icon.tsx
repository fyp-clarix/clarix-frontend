import type { ProposedAction, Recommendation } from "@/lib/api";
import { cn } from "@/lib/utils";
import {
  CopyIcon,
  PackageCheckIcon,
  PackageXIcon,
  ShieldAlertIcon,
  SparklesIcon,
  UserRoundPlusIcon,
} from "lucide-react";
import type { UrgencyTone } from "../../lib/urgency";

/** The tile colour carries the priority: red high, amber medium, sage low. */
export const TONE_TILE: Record<UrgencyTone, string> = {
  high: "bg-destructive/18 text-destructive ring-destructive/50",
  mid: "bg-amber-500/22 text-amber-700 ring-amber-600/50 dark:text-amber-300",
  low: "bg-[#7f9a8e]/22 text-[#3f5f51] ring-[#7f9a8e]/55 dark:text-[#a8cbb9]",
};
export const TONE_BAR: Record<UrgencyTone, string> = {
  high: "bg-destructive",
  mid: "bg-amber-500",
  low: "bg-[#7f9a8e]",
};

const ICON = { className: "size-5", strokeWidth: 1.75 } as const;

function iconFor(r: Pick<Recommendation, "type" | "proposedAction">) {
  switch (r.type) {
    case "RESOURCE_MATCH":
      return <PackageCheckIcon {...ICON} />;
    case "SHORTAGE_ALERT":
      return <PackageXIcon {...ICON} />;
    case "VOLUNTEER_MATCH":
      return <UserRoundPlusIcon {...ICON} />;
    case "REVIEW_FLAG":
      return (r.proposedAction as ProposedAction).kind ===
        "SUSPICIOUS_APPEAL" ||
        (r.proposedAction as ProposedAction).kind === "SUSPICIOUS_EVIDENCE" ? (
        <ShieldAlertIcon {...ICON} />
      ) : (
        <CopyIcon {...ICON} />
      );
    default:
      return <SparklesIcon {...ICON} />;
  }
}

/** One icon per kind of suggestion: stock match, shortage, volunteers, duplicate, appeal to check. */
export function SuggestionIcon({
  suggestion,
  tone,
  className,
}: {
  suggestion: Pick<Recommendation, "type" | "proposedAction">;
  tone: UrgencyTone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "grid size-10 shrink-0 place-items-center rounded-md ring-1",
        TONE_TILE[tone],
        className,
      )}
      aria-hidden="true"
    >
      {iconFor(suggestion)}
    </span>
  );
}
