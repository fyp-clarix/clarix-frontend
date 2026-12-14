import { cn } from "@/lib/utils";
import { Loader2Icon } from "lucide-react";

type LookupState = "idle" | "looking" | "found" | "none" | "failed";

/** How the address lookup for a placed point went, with the attribution OpenStreetMap asks for. */
export function AddressLookupNote({ state }: { state: LookupState }) {
  return (
    <p className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-muted-foreground" aria-live="polite">
      <span className={cn("inline-flex items-center gap-1.5", state === "failed" && "text-destructive")}>
        {state === "looking" && <Loader2Icon className="size-3.5 motion-safe:animate-spin" aria-hidden="true" />}
      </span>
    </p>
  );
}
