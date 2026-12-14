"use client";

import { CategoryChip } from "@/components/display/category-chip";
import { Skeleton } from "@/components/ui/skeleton";
import { useParticipations } from "@/features/event/queries";
import { useMyDonations } from "@/features/donation/queries";
import { useMyVolunteerAssignments } from "@/features/mission/queries/volunteer";
import { useMyRequests } from "@/features/request/queries";
import { progressShares } from "@/features/request/lib/progress";
import type { Account, AidRequest } from "@/lib/api";
import { formatAmount, TOKEN_SYMBOL } from "@/lib/token-amount";
import { cn } from "@/lib/utils";
import {
  ArrowRightIcon,
  HandCoinsIcon,
  HandHelpingIcon,
  MailIcon,
} from "lucide-react";
import Link from "next/link";
import { sectionTitle } from "../lib/event-colors";

const card =
  "relative grid min-w-0 snap-start grid-cols-[auto_minmax(0,1fr)] items-center gap-3 overflow-hidden rounded-sm border border-border bg-card p-3.5";

// Where a request or donation is seen by others: its event page window, or the appeal page.
const publicHref = (requestId: string, eventId: string | null | undefined) =>
  eventId ? `/events/${eventId}?request=${requestId}` : `/appeals/${requestId}`;

// The average share completed across the request's items: items differ in unit, so shares, not quantities.
function completion(request: AidRequest) {
  if (request.status === "TARGET_MET") return 100;
  const shares = request.items
    .filter((item) => item.status !== "CLOSED")
    .map(
      (item) => progressShares(item.progress, item.targetQuantity).completed,
    );
  return shares.length
    ? Math.round(shares.reduce((a, b) => a + b, 0) / shares.length)
    : 0;
}

/**
 * Your own requests with how close each is, mission offers waiting for your answer, and for organization staff the
 * invitations waiting for their organization.
 */
export function ActivityStrip({ account }: { account: Account }) {
  const membership = account.membership;
  const requests = useMyRequests({ page: 1, pageSize: 8 });
  const invitations = useParticipations(
    membership?.organizationId ?? "",
    { status: "PENDING", pageSize: 20 },
    !!membership,
  );
  const offers = useMyVolunteerAssignments({ status: "OFFERED", pageSize: 20 });
  const donations = useMyDonations({ pageSize: 3 });
  const given = donations.data?.items ?? [];
  const pending = membership ? (invitations.data?.items ?? []) : [];
  const offered = offers.data?.items ?? [];
  const items = requests.data?.items ?? [];
  const loading = requests.isLoading || (!!membership && invitations.isLoading);
  // Nothing to show: the section stays out of the way entirely.
  if (
    !loading &&
    !requests.isError &&
    items.length === 0 &&
    pending.length === 0 &&
    offered.length === 0 &&
    given.length === 0
  )
    return null;

  return (
    <section aria-labelledby="home-activity" className="grid gap-4">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <div>
          <h2 id="home-activity" className={sectionTitle}>
            Your activity
          </h2>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {membership
              ? `Your requests, and what's waiting for ${membership.organizationName}.`
              : "Requests you've made and how close each one is."}
          </p>
        </div>
        <Link
          href="/requests"
          className="inline-flex items-center gap-1 text-sm text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
        >
          My requests <ArrowRightIcon className="size-3.5" aria-hidden="true" />
        </Link>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-20 rounded-sm" />
          ))}
        </div>
      ) : requests.isError ? (
        <p className="rounded-sm border border-border bg-card px-4 py-5 text-sm text-muted-foreground">
          Couldn&apos;t load your activity.{" "}
          <button
            type="button"
            className="text-foreground underline underline-offset-4"
            onClick={() => requests.refetch()}
          >
            Retry
          </button>
        </p>
      ) : (
        <ul className="grid snap-x snap-mandatory auto-cols-[85%] grid-flow-col gap-3 overflow-x-auto pb-1.5 sm:auto-cols-[minmax(15.5rem,1fr)]">
          {offered.map((offer) => (
            <li key={offer.id} className="contents">
              <Link
                href="/volunteer"
                className={cn(
                  card,
                  "border-primary/50 transition-colors hover:border-primary",
                )}
              >
                <span className="grid size-11.5 place-items-center rounded-full bg-primary/15 text-primary">
                  <HandHelpingIcon className="size-5" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="line-clamp-2 text-sm leading-snug font-semibold">
                    Mission offer: {offer.mission.item.description}
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                    {offer.mission.request.location.name} · Answer in My
                    missions
                  </span>
                </span>
              </Link>
            </li>
          ))}
          {pending.map((invitation) => (
            <li key={invitation.id} className="contents">
              <Link
                href={`/organizations/${membership!.organizationId}/workspace/events`}
                className={cn(
                  card,
                  "border-primary/50 transition-colors hover:border-primary",
                )}
              >
                <span className="grid size-11.5 place-items-center rounded-full bg-primary/15 text-primary">
                  <MailIcon className="size-5" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="line-clamp-2 text-sm leading-snug font-semibold">
                    {invitation.event.title} invites your organization
                  </span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    {invitation.role === "LEAD" ? "To lead · " : ""}Respond in
                    your workspace
                  </span>
                </span>
              </Link>
            </li>
          ))}
          {items.map((request) => (
            <li key={request.id} className="contents">
              <Link
                href={`/requests/${request.id}`}
                className={cn(
                  card,
                  "pb-4 transition-colors hover:border-foreground/40",
                )}
              >
                {request.items[0] ? (
                  <CategoryChip
                    code={request.items[0].category.code}
                    size="lg"
                  />
                ) : (
                  <span className="size-13" />
                )}
                <span className="min-w-0">
                  <span className="line-clamp-2 text-sm leading-snug font-semibold">
                    {request.title}
                  </span>
                  <span className="mt-1 block truncate text-xs text-muted-foreground">
                    <span className="font-mono font-semibold text-foreground tabular-nums">
                      {completion(request)}%
                    </span>{" "}
                    · {request.status === "TARGET_MET" ? "Target met" : "Open"}{" "}
                    · {request.event?.title ?? "Appeal"}
                  </span>
                </span>
                <span
                  className="absolute inset-x-0 bottom-0 h-1 bg-secondary"
                  aria-hidden="true"
                >
                  <span
                    className="block h-full bg-chart-2 transition-[width] duration-700 motion-reduce:transition-none"
                    style={{ width: `${completion(request)}%` }}
                  />
                </span>
              </Link>
            </li>
          ))}
          {given.length > 0 && (
            <li className="contents">
              <Link
                href="/profile"
                className={cn(
                  card,
                  "transition-colors hover:border-foreground/40",
                )}
              >
                <span className="grid size-11.5 place-items-center rounded-full bg-chart-2/15 text-chart-2">
                  <HandCoinsIcon className="size-5" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">
                    Your donations · {donations.data?.total}
                  </span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    See them all on your profile
                  </span>
                </span>
              </Link>
            </li>
          )}
          {given.map((donation) => (
            <li key={donation.id} className="contents">
              <Link
                href={publicHref(
                  donation.item.request.id,
                  donation.item.request.eventId,
                )}
                className={cn(
                  card,
                  "transition-colors hover:border-foreground/40",
                )}
              >
                <span className="grid size-11.5 place-items-center rounded-full bg-secondary text-muted-foreground">
                  <HandCoinsIcon className="size-4.5" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="line-clamp-2 text-sm leading-snug font-semibold">
                    {donation.item.description}
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                    {formatAmount(donation.tokenAmount)} {TOKEN_SYMBOL} ·{" "}
                    {donation.status === "CONFIRMED"
                      ? "Received"
                      : donation.status === "PENDING"
                        ? "Confirming on Sepolia"
                        : "Failed"}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
