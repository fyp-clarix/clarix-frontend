"use client";

import { CreateEventDialog } from "@/features/event/components/dialogs/create-event-dialog";
import type { CreateEventOutput } from "@/features/event/form-schemas";
import {
  Building2Icon,
  HandHeartIcon,
  MailPlusIcon,
  PlusIcon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { useCreateEvent } from "../../queries";

// Pills on a tinted band, so the actions read as buttons, apart from the bordered figure tiles below.
const pill =
  "group inline-flex h-10 min-w-0 items-center gap-2 rounded-full border border-border bg-card px-3.5 text-[13.5px] font-medium text-foreground transition-colors hover:border-foreground/40 hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
const primaryPill =
  "inline-flex h-10 items-center gap-2 rounded-full bg-primary px-4 text-[13.5px] font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

function Badge({ count }: { count: number }) {
  if (!count) return null;
  return (
    <span className="rounded-full bg-destructive px-1.5 font-mono text-[10.5px] text-white tabular-nums">
      {count}
    </span>
  );
}

/**
 * The admin's common jobs, one click away: create an event (then invite its lead on the event's page), review
 * applications, invite a lead to an event that has none, and review appeals. Everything else is in the admin rail.
 */
export function QuickActions({
  pendingApplications,
  eventWithoutLead,
}: {
  pendingApplications: number;
  eventWithoutLead: { id: string; title: string } | null;
}) {
  const router = useRouter();
  const create = useCreateEvent();
  const [creating, setCreating] = useState(false);

  async function createEvent(values: CreateEventOutput, cover: File | null) {
    const { event, coverSaved } = await create.mutateAsync({
      body: values,
      cover,
    });
    if (!coverSaved)
      toast.warning(
        `${event.title} was created, but its cover didn't upload. Add it from the event's page.`,
      );
    toast.success(`${event.title} created. Invite its lead next.`);
    router.push(`/admin/events/${event.id}`);
  }

  return (
    <section
      aria-label="Quick actions"
      className="flex flex-wrap items-center gap-2 rounded-xl bg-secondary/70 p-2 ring-1 ring-border/60 ring-inset"
    >
      <span className="px-2.5 font-mono text-[10.5px] tracking-[0.14em] text-muted-foreground uppercase">
        Quick actions
      </span>
      <button
        type="button"
        className={primaryPill}
        onClick={() => setCreating(true)}
        aria-haspopup="dialog"
      >
        <PlusIcon className="size-4" aria-hidden="true" />
        Create event
      </button>
      <Link
        href="/admin/organizations"
        className={pill}
        title="Approve or reject organizations"
      >
        <Building2Icon className="size-4 text-primary" aria-hidden="true" />
        Review applications
        <Badge count={pendingApplications} />
      </Link>
      {eventWithoutLead && (
        <Link
          href={`/admin/events/${eventWithoutLead.id}`}
          className={pill}
          title={`${eventWithoutLead.title} has no lead yet`}
        >
          <MailPlusIcon
            className="size-4 shrink-0 text-primary"
            aria-hidden="true"
          />
          <span className="truncate">
            Invite a lead · {eventWithoutLead.title}
          </span>
        </Link>
      )}
      <Link
        href="/admin/appeals"
        className={pill}
        title="Flags and urgency for funds-only appeals"
      >
        <HandHeartIcon className="size-4 text-primary" aria-hidden="true" />
        Review appeals
      </Link>
      <CreateEventDialog
        open={creating}
        onClose={() => setCreating(false)}
        onSubmit={createEvent}
      />
    </section>
  );
}
