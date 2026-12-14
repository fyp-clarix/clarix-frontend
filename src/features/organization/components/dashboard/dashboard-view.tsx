"use client";

import { SuggestionsPreview } from "@/features/agent/components/suggestions/suggestions-preview";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { useNow } from "@/hooks/use-now";
import { formatAmount, TOKEN_SYMBOL } from "@/lib/token-amount";
import { plural } from "@/lib/quantity";
import {
  BoxesIcon,
  CalendarRangeIcon,
  HandHeartIcon,
  MailIcon,
  PackageMinusIcon,
  RouteIcon,
  UserRoundSearchIcon,
  WalletIcon,
} from "lucide-react";
import { useParams } from "next/navigation";
import { useViewer } from "../../hooks/use-viewer";
import {
  useDashboardInventory,
  useDashboardMissions,
  useDashboardParticipations,
  useDashboardProposals,
  useDashboardRequests,
  useDashboardWallet,
} from "../../queries/dashboard";
import {
  NeedsYou,
  StatTile,
  type NeedsYouItem,
} from "@/components/display/dashboard";
import { EventsPreview } from "./events-preview";
import { roleAllows } from "@/lib/roles";

const ROLE: Record<string, string> = {
  ORG_ADMIN: "Org admin",
  LEAD_COORDINATOR: "Lead coordinator",
  COORDINATOR: "Coordinator",
  STAFF: "Staff",
};
const today = new Intl.DateTimeFormat("en-MY", {
  weekday: "long",
  day: "numeric",
  month: "long",
});
// Suggestions are reviewed by these roles (convenience only; the backend decides).
const REVIEWERS = ["LEAD_COORDINATOR", "COORDINATOR"] as const;

/**
 * Workspace → Dashboard: the organization at a glance. Figures link to their pages, "Needs you" lists what waits on
 * the organization, the agents' most pressing suggestions sit beside it, and its events below.
 */
export function DashboardView() {
  const { orgId } = useParams<{ orgId: string }>();
  const { account } = useAuth();
  const viewer = useViewer();
  const now = useNow();
  const role = account?.membership?.role ?? "";
  const base = `/organizations/${orgId}/workspace`;

  const participations = useDashboardParticipations(orgId);
  const requests = useDashboardRequests(orgId);
  const missions = useDashboardMissions(orgId);
  const proposals = useDashboardProposals(orgId);
  const inventory = useDashboardInventory(orgId);
  const wallet = useDashboardWallet(orgId);

  const parts = participations.data?.items ?? [];
  const activeEvents = parts.filter((p) => p.status === "ACTIVE").length;
  const invitations = parts.filter((p) => p.status === "PENDING");
  const openRequests = (requests.data?.items ?? []).filter(
    (r) => r.status === "OPEN",
  );
  const openItems = openRequests.reduce(
    (n, r) => n + r.items.filter((i) => i.status === "OPEN").length,
    0,
  );
  const missionRows = missions.data?.items ?? [];
  const inProgress = missionRows.filter(
    (m) => m.status === "IN_PROGRESS",
  ).length;
  const waitingVolunteers = missionRows.filter(
    (m) => m.status === "CREATED",
  ).length;
  const toDecide = proposals.data?.total ?? 0;
  // Decided on the event's Allocation tab; asks from several events open the events list.
  const decideEvents = new Set(
    (proposals.data?.items ?? []).map((p) => p.event.id),
  );
  const decideHref =
    decideEvents.size === 1
      ? `${base}/events/${[...decideEvents][0]}?tab=allocation`
      : `${base}/events`;
  const stock = inventory.data?.items ?? [];
  const low = stock.filter(
    (s) =>
      s.lowStockThreshold !== null &&
      Number(s.availableQuantity) <= Number(s.lowStockThreshold),
  );

  const needs: NeedsYouItem[] = [
    ...invitations.map((p) => ({
      key: `inv-${p.id}`,
      href: `${base}/events`,
      icon: MailIcon,
      title: `Invitation to ${p.role === "LEAD" ? "lead" : "join"} ${p.event.title}`,
      detail: "Accept to declare your stock, or decline",
      tone: "action" as const,
    })),
    ...(toDecide > 0
      ? [
          {
            key: "decide",
            href: decideHref,
            icon: RouteIcon,
            title: `${plural(toDecide, "allocation")} of your stock to decide`,
            detail: "An event's lead asked for your stock",
            tone: "action" as const,
          },
        ]
      : []),
    ...(waitingVolunteers > 0
      ? [
          {
            key: "vol",
            href: `${base}/missions`,
            icon: UserRoundSearchIcon,
            title: `${plural(waitingVolunteers, "mission")} waiting for a volunteer`,
            tone: "action" as const,
          },
        ]
      : []),
    ...low.slice(0, 3).map((s) => ({
      key: `low-${s.id}`,
      href: `${base}/inventory`,
      icon: PackageMinusIcon,
      title: `Low stock: ${s.name}`,
      detail: `${s.availableQuantity} ${s.unit} left at ${s.location.name}`,
      tone: "warn" as const,
    })),
  ];
  const needsLoading =
    participations.isLoading ||
    proposals.isLoading ||
    missions.isLoading ||
    inventory.isLoading;
  const reviewer = roleAllows(account?.membership?.role, REVIEWERS);

  return (
    <div className="grid gap-6">
      <header className="grid gap-2">
        <p className="min-h-4 font-mono text-[11px] tracking-[0.14em] text-muted-foreground uppercase">
          {now ? today.format(now) : ""}
        </p>
        <h1 className="font-heading text-5xl leading-none font-extrabold text-foreground uppercase">
          Dashboard
        </h1>
        <p className="text-sm text-muted-foreground">
          {viewer.membership?.organizationName}
          {ROLE[role] && ` · you're ${ROLE[role].toLowerCase()}`}
        </p>
      </header>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <StatTile
          href={`${base}/events`}
          icon={CalendarRangeIcon}
          label="Events"
          value={String(activeEvents)}
          note={
            invitations.length
              ? `${plural(invitations.length, "invitation")} waiting`
              : "taking part"
          }
          loading={participations.isLoading}
        />
        <StatTile
          href={`${base}/requests`}
          icon={HandHeartIcon}
          label="Open requests"
          value={String(openRequests.length)}
          note={
            openItems
              ? `${plural(openItems, "item")} still open`
              : "nothing open"
          }
          loading={requests.isLoading}
        />
        <StatTile
          href={`${base}/missions`}
          icon={RouteIcon}
          label="Missions"
          value={String(inProgress)}
          note={toDecide ? `${toDecide} to decide` : "in progress"}
          warn={toDecide > 0}
          loading={missions.isLoading}
        />
        <StatTile
          href={`${base}/inventory`}
          icon={BoxesIcon}
          label="Stock lines"
          value={String(stock.length)}
          note={
            low.length ? `${low.length} running low` : "all above their alert"
          }
          warn={low.length > 0}
          loading={inventory.isLoading}
        />
        {!wallet.isError && (
          <StatTile
            href={`${base}/wallet`}
            icon={WalletIcon}
            label="Wallet"
            value={wallet.data ? formatAmount(wallet.data.balances.trnsk) : "—"}
            note={TOKEN_SYMBOL}
            loading={wallet.isLoading}
          />
        )}
      </div>

      <div
        className={
          reviewer
            ? "grid gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]"
            : "grid gap-4"
        }
      >
        {reviewer && <SuggestionsPreview orgId={orgId} now={now} />}
        <NeedsYou items={needs} loading={needsLoading} matchRow={reviewer} />
      </div>

      <EventsPreview orgId={orgId} participations={parts} />
    </div>
  );
}
