import { EntityAvatar } from "@/components/display/entity-avatar";
import { plural } from "@/lib/quantity";
import { cn } from "@/lib/utils";
import { CrownIcon } from "lucide-react";
import Link from "next/link";

export type StackOrg = {
  id: string;
  name: string;
  logoUrl: string | null;
  lead: boolean;
  /** Said after the name on hover and to screen readers, e.g. "Lead" or "Invited". */
  caption?: string;
  /** Not taking part yet (invited, declined): drawn faded. */
  muted?: boolean;
};

const SHOWN = 8;

/**
 * Who takes part, as one row of round pictures that overlap, the lead first with a small crown on top. Hovering the row
 * spreads them apart and names the one under the pointer; a click opens its public profile. Past eight, the rest are a
 * count.
 */
export function OrgStack({
  orgs,
  className,
}: {
  orgs: StackOrg[];
  className?: string;
}) {
  if (orgs.length === 0) return null;
  const sorted = [...orgs].sort(
    (a, b) =>
      Number(b.lead) - Number(a.lead) || Number(!!a.muted) - Number(!!b.muted),
  );
  const shown = sorted.slice(0, SHOWN);
  const rest = sorted.slice(SHOWN);

  return (
    <div
      className={cn("flex flex-wrap items-center gap-x-3 gap-y-2", className)}
    >
      {/* Room above for the crown. */}
      <ul
        aria-label="Organizations taking part"
        className="group/stack flex items-center pt-2.5"
      >
        {shown.map((org, i) => {
          const said = org.caption ? `${org.name} · ${org.caption}` : org.name;
          return (
            <li
              key={org.id}
              className={cn(
                "group/org relative transition-[margin] duration-200 ease-out motion-reduce:transition-none",
                // Spread apart while the row is hovered or one of them has the keyboard.
                i > 0 &&
                  "-ml-2.5 group-focus-within/stack:ml-1.5 group-hover/stack:ml-1.5",
              )}
            >
              <Link
                href={`/organizations/${org.id}`}
                aria-label={said}
                className="relative block rounded-full transition-transform hover:z-10 hover:-translate-y-0.5 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none motion-reduce:hover:translate-y-0"
              >
                {org.lead && (
                  <CrownIcon
                    className="absolute -top-3 left-1/2 size-3.5 -translate-x-1/2 fill-chart-1 text-chart-1"
                    aria-hidden="true"
                  />
                )}
                <EntityAvatar
                  url={org.logoUrl}
                  id={org.id}
                  name=""
                  size={36}
                  kind="organization"
                  className={cn(
                    "block rounded-full ring-2 ring-card",
                    org.muted && "opacity-45 grayscale",
                  )}
                />
                <span
                  role="presentation"
                  className="pointer-events-none absolute top-full left-1/2 z-20 mt-2 -translate-x-1/2 rounded-sm bg-foreground px-2 py-1 text-xs font-medium whitespace-nowrap text-background opacity-0 shadow-md transition-opacity group-hover/org:opacity-100 group-has-focus-visible/org:opacity-100 motion-reduce:transition-none"
                >
                  {org.name}
                  {org.caption && (
                    <span className="opacity-70"> · {org.caption}</span>
                  )}
                </span>
              </Link>
            </li>
          );
        })}
        {rest.length > 0 && (
          <li className="-ml-2.5 transition-[margin] duration-200 ease-out group-focus-within/stack:ml-1.5 group-hover/stack:ml-1.5 motion-reduce:transition-none">
            <span
              title={rest.map((org) => org.name).join(", ")}
              className="grid size-9 place-items-center rounded-full bg-muted font-mono text-[11px] font-semibold text-foreground tabular-nums ring-2 ring-card"
            >
              +{rest.length}
            </span>
          </li>
        )}
      </ul>
      <span className="pt-2.5 font-mono text-xs text-muted-foreground">
        {plural(orgs.length, "organization")}
      </span>
    </div>
  );
}
