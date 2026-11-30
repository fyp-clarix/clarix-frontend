import { EntityAvatar } from "@/components/display/entity-avatar";
import { cn } from "@/lib/utils";
import { CrownIcon } from "lucide-react";
import Link from "next/link";

export type OrgTile = { id: string; name: string; logoUrl: string | null; lead: boolean; caption?: string };

/** "Organized by": a grid of large logos with the name underneath, a crown on the lead. Each opens the public profile. */
export function OrgTileGrid({ orgs, className }: { orgs: OrgTile[]; className?: string }) {
  return (
    <ul className={cn("grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5", className)}>
      {orgs.map((org) => (
        <li key={org.id} className="grid">
          <Link
            href={`/organizations/${org.id}`}
            className="group relative grid justify-items-center gap-3 rounded-sm border border-border bg-card px-3 pt-6 pb-4 text-center no-underline transition-[border-color,transform] hover:-translate-y-0.5 hover:border-foreground/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none motion-reduce:hover:translate-y-0"
          >
            {org.lead && (
              <span className="absolute top-2.5 right-2.5 grid size-7 place-items-center rounded-full bg-primary text-primary-foreground" title="Lead organization">
                <CrownIcon className="size-3.5" aria-hidden="true" />
                <span className="sr-only">Lead organization</span>
              </span>
            )}
            <EntityAvatar url={org.logoUrl} id={org.id} name={org.name} size={72} kind="organization" className="rounded-md" />
            <span className="grid gap-0.5">
              <span className="line-clamp-2 text-sm leading-snug font-semibold text-foreground">{org.name}</span>
              {org.caption && <span className="font-mono text-[10.5px] tracking-[0.08em] text-muted-foreground uppercase">{org.caption}</span>}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
