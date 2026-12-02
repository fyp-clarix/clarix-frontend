import { cn } from "@/lib/utils";
import Link from "next/link";
import type { ReactNode } from "react";

/**
 * An organization's name (and logo) linking to its public profile, where its funds and activity are listed. Never put
 * one inside another link or button.
 */
export function OrgLink({ id, children, className }: { id: string; children: ReactNode; className?: string }) {
  return (
    <Link href={`/organizations/${id}`} className={cn("inline-flex min-w-0 items-center gap-2 underline-offset-2 hover:underline", className)}>
      {children}
    </Link>
  );
}
