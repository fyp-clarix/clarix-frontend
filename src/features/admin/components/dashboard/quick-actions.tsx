"use client";

import { CreateEventDialog } from "@/features/event/components/dialogs/create-event-dialog";
import type { CreateEventOutput } from "@/features/event/form-schemas";
import { cn } from "@/lib/utils";
import { Building2Icon, HandHeartIcon, MailPlusIcon, PlusIcon, ShieldCheckIcon, StarIcon, UserCogIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { useCreateEvent } from "../../queries";

const tile =
  "group flex items-center gap-3 rounded-md border border-border bg-card px-4 py-3 text-left transition-colors hover:border-foreground/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

function Tile({ icon, title, hint, badge, primary }: { icon: ReactNode; title: string; hint: string; badge?: number; primary?: boolean }) {
  return (
    <>
      <span className={cn("grid size-9 shrink-0 place-items-center rounded-full", primary ? "bg-primary text-primary-foreground" : "bg-primary/12 text-primary")} aria-hidden="true">
        {icon}
      </span>
      <span className="grid min-w-0 flex-1">
        <span className="flex items-center gap-2 text-[14px] font-semibold">
          {title}
          {!!badge && <span className="rounded-full bg-destructive px-1.5 font-mono text-[10.5px] text-white tabular-nums">{badge}</span>}
        </span>
        <span className="truncate text-[12px] text-muted-foreground">{hint}</span>
      </span>
    </>
  );
}

/**
 * The admin's common jobs, one click away: create an event (then invite its lead on the event's page), review
 * applications, invite a lead to an event that has none, feature events, manage accounts and check the public record.
 */
export function QuickActions({ pendingApplications, eventWithoutLead }: { pendingApplications: number; eventWithoutLead: { id: string; title: string } | null }) {
  const router = useRouter();
  const create = useCreateEvent();
  const [creating, setCreating] = useState(false);

  async function createEvent(values: CreateEventOutput) {
    const event = await create.mutateAsync(values);
    toast.success(`${event.title} created. Invite its lead next.`);
    router.push(`/admin/events/${event.id}`);
  }

  return (
    <section aria-label="Quick actions" className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
      <button type="button" className={tile} onClick={() => setCreating(true)} aria-haspopup="dialog">
        <Tile primary icon={<PlusIcon className="size-4.5" />} title="Create event" hint="Start a relief operation, then invite its lead" />
      </button>
      <Link href="/admin/organizations" className={tile}>
        <Tile icon={<Building2Icon className="size-4.5" />} title="Review applications" hint="Approve or reject organizations" badge={pendingApplications} />
      </Link>
      {eventWithoutLead ? (
        <Link href={`/admin/events/${eventWithoutLead.id}`} className={tile}>
          <Tile icon={<MailPlusIcon className="size-4.5" />} title="Invite a lead" hint={`${eventWithoutLead.title} has no lead yet`} />
        </Link>
      ) : (
        <Link href="/admin/events" className={tile}>
          <Tile icon={<StarIcon className="size-4.5" />} title="Feature events" hint="Choose what the home page shows first" />
        </Link>
      )}
      <Link href="/admin/accounts" className={tile}>
        <Tile icon={<UserCogIcon className="size-4.5" />} title="Manage accounts" hint="Find, suspend or reactivate people" />
      </Link>
      <Link href="/admin/appeals" className={tile}>
        <Tile icon={<HandHeartIcon className="size-4.5" />} title="Review appeals" hint="Flags and urgency for funds-only appeals" />
      </Link>
      <Link href="/transparency" className={tile}>
        <Tile icon={<ShieldCheckIcon className="size-4.5" />} title="Check the public record" hint="Money trail, activity and blockchain proofs" />
      </Link>
      <CreateEventDialog open={creating} onClose={() => setCreating(false)} onSubmit={createEvent} />
    </section>
  );
}
