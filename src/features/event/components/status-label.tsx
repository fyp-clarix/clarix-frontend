import { cn } from "@/lib/utils";

/** A status as a coloured dot and its label, like the account and member tables. */
export function StatusLabel({
  status,
  className,
}: {
  status: { label: string; dot: string };
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 text-sm whitespace-nowrap",
        className,
      )}
    >
      <span
        className={cn("size-1.5 shrink-0 rounded-full", status.dot)}
        aria-hidden="true"
      />
      {status.label}
    </span>
  );
}
