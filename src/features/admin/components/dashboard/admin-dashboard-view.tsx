"use client";

import {
  NeedsYou,
  StatTile,
  type NeedsYouItem,
} from "@/components/display/dashboard";
import { SuggestionsPreview } from "@/features/agent/components/suggestions/suggestions-preview";
import { UrgencyList } from "@/features/agent/components/urgency/urgency-list";
import { useNow } from "@/hooks/use-now";
import { shortHex, txUrl } from "@/lib/etherscan";
import { dateTimeFormat } from "@/lib/format";
import { plural } from "@/lib/quantity";
import {
  ActivityIcon,
  ArrowRightIcon,
  Building2Icon,
  CalendarRangeIcon,
  CalendarX2Icon,
  HandHeartIcon,
  ShieldCheckIcon,
  SirenIcon,
  UsersIcon,
} from "lucide-react";
import Link from "next/link";
import { QuickActions } from "./quick-actions";
import {
  useDashboardAccountCounts,
  useDashboardAppealUrgency,
  useDashboardEvents,
  useDashboardHealthAlerts,
  useDashboardLatestBatch,
  useDashboardOrganizations,
} from "../../queries";

const today = new Intl.DateTimeFormat("en-MY", {
  weekday: "long",
  day: "numeric",
  month: "long",
});
const panel =
  "grid content-start gap-3 rounded-md border border-border bg-card p-5";
const panelTitle = "font-heading text-xl leading-none font-extrabold uppercase";
const URGENT = 70;
const ALERT_TEXT: Record<string, string> = {
  ANCHORING_STALLED: "Blockchain recording is stuck",
  GAS_WALLET_LOW: "The gas wallet is running low",
  AUDIT_SIGNER_LOW: "The recording wallet is running low",
  TRANSAK_REFUSING: "Payments are being refused",
};

/**
 * Admin → Dashboard: the platform at a glance. Figures link to their admin pages; "Needs you" lists what waits on the
 * system admin (applications, events with no lead, urgent appeals, health alerts); then the agents' flags, the most
 * urgent appeals and the latest blockchain record.
 */
export function AdminDashboardView() {
  const now = useNow();
  const accounts = useDashboardAccountCounts();
  const orgs = useDashboardOrganizations();
  const events = useDashboardEvents();
  const appeals = useDashboardAppealUrgency();
  const batch = useDashboardLatestBatch();
  const alerts = useDashboardHealthAlerts();

  const eventRows = events.data?.items ?? [];
  const active = eventRows.filter((e) => e.status === "ACTIVE").length;
  const noLead = eventRows.filter(
    (e) => e.status === "AWAITING_LEAD" || e.status === "PAUSED_AWAITING_LEAD",
  );
  const appealRows = appeals.data ?? [];
  const urgent = appealRows.filter((a) => a.score >= URGENT);
  const pending = orgs.pending.data;
  const latest = batch.data?.items[0];

  const needs: NeedsYouItem[] = [
    ...(alerts.data ?? []).map((n) => {
      const p = n.params as { check?: string; detail?: string };
      return {
        key: n.id,
        href: "/notifications",
        icon: SirenIcon,
        title: ALERT_TEXT[p.check ?? ""] ?? "System alert",
        detail: p.detail,
        tone: "warn" as const,
      };
    }),
    ...(pending?.items ?? []).map((o) => ({
      key: o.id,
      href: "/admin/organizations",
      icon: Building2Icon,
      title: `${o.name} applied to join`,
      detail: `${o.type === "NGO" ? "NGO" : "Government agency"} · by ${o.applicant.displayName}`,
      tone: "action" as const,
    })),
    ...(pending && pending.total > pending.items.length
      ? [
          {
            key: "more-apps",
            href: "/admin/organizations",
            icon: Building2Icon,
            title: `${pending.total - pending.items.length} more applications`,
            tone: "action" as const,
          },
        ]
      : []),
    ...noLead.map((e) => ({
      key: e.id,
      href: `/admin/events/${e.id}`,
      icon: CalendarX2Icon,
      title: `${e.title} has no lead`,
      detail: e.pendingLead
        ? `Waiting for ${e.pendingLead.organizationName} to accept`
        : "Invite a lead organization",
      tone: (e.pendingLead ? "action" : "warn") as "action" | "warn",
    })),
    ...(urgent.length
      ? [
          {
            key: "urgent",
            href: "/admin/appeals",
            icon: HandHeartIcon,
            title: `${plural(urgent.length, "appeal")} scored urgent`,
            detail: "Urgency 70 or more",
            tone: "warn" as const,
          },
        ]
      : []),
  ];
  const needsLoading =
    orgs.pending.isLoading || events.isLoading || alerts.isLoading;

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
          The whole platform at a glance, for the system administrator.
        </p>
      </header>

      <QuickActions
        pendingApplications={pending?.total ?? 0}
        // An event to invite a lead to: no lead and no invitation already waiting.
        eventWithoutLead={noLead.find((e) => !e.pendingLead) ?? null}
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatTile
          href="/admin/accounts"
          icon={UsersIcon}
          label="Accounts"
          value={String(accounts.data?.active ?? 0)}
          note={
            accounts.data
              ? accounts.data.suspended
                ? `${accounts.data.suspended} suspended`
                : "active"
              : null
          }
          loading={accounts.isLoading}
        />
        <StatTile
          href="/admin/organizations"
          icon={Building2Icon}
          label="Organizations"
          value={String(orgs.verified.data?.total ?? 0)}
          note={
            pending?.total ? `${pending.total} waiting for review` : "verified"
          }
          warn={!!pending?.total}
          loading={orgs.verified.isLoading}
        />
        <StatTile
          href="/admin/events"
          icon={CalendarRangeIcon}
          label="Events"
          value={String(active)}
          note={noLead.length ? `${noLead.length} without a lead` : "active"}
          warn={noLead.length > 0}
          loading={events.isLoading}
        />
        <StatTile
          href="/admin/appeals"
          icon={HandHeartIcon}
          label="Open appeals"
          value={String(appealRows.length)}
          note={urgent.length ? `${urgent.length} urgent` : "none urgent"}
          warn={urgent.length > 0}
          loading={appeals.isLoading}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <SuggestionsPreview
          now={now}
          viewAllHref="/admin/appeals"
          title="Flags to review"
        />
        <NeedsYou
          items={needs}
          loading={needsLoading}
          matchRow
          allClear="All clear. Nothing waits on you."
        />
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <section aria-labelledby="dash-appeals" className={panel}>
          <div className="flex items-center justify-between gap-3">
            <h2 id="dash-appeals" className={panelTitle}>
              Most urgent appeals
            </h2>
            <Link
              href="/admin/appeals"
              className="inline-flex items-center gap-1 text-[13px] font-medium text-primary underline-offset-2 hover:underline"
            >
              All appeals{" "}
              <ArrowRightIcon className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
          <UrgencyList
            items={appealRows.slice(0, 5)}
            isLoading={appeals.isLoading}
            canOverride
            hrefFor={(id) => `/appeals/${id}`}
            empty="No open appeal has been scored yet."
          />
        </section>

        <section aria-labelledby="dash-chain" className={panel}>
          <div className="flex items-center justify-between gap-3">
            <h2 id="dash-chain" className={panelTitle}>
              Blockchain record
            </h2>
            <Link
              href="/transparency"
              className="inline-flex items-center gap-1 text-[13px] font-medium text-primary underline-offset-2 hover:underline"
            >
              Transparency{" "}
              <ArrowRightIcon className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
          {batch.isLoading ? null : latest ? (
            <>
              <p className="flex items-center gap-2 text-sm">
                <ShieldCheckIcon
                  className="size-4 text-chart-2"
                  aria-hidden="true"
                />
                Batch{" "}
                <strong className="font-semibold">{latest.batchNumber}</strong>{" "}
                {latest.anchoredAt
                  ? `recorded ${dateTimeFormat.format(new Date(latest.anchoredAt))}`
                  : "waiting to be recorded"}
              </p>
              <dl className="grid grid-cols-2 gap-3 border-t border-border pt-3 text-[13px]">
                <div>
                  <dt className="font-mono text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
                    Records in it
                  </dt>
                  <dd className="font-heading text-2xl font-extrabold tabular-nums">
                    {latest.leafCount}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
                    Batches so far
                  </dt>
                  <dd className="font-heading text-2xl font-extrabold tabular-nums">
                    {batch.data?.total ?? 0}
                  </dd>
                </div>
              </dl>
              {latest.chainTxHash && (
                <a
                  href={txUrl(latest.chainTxHash)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex w-fit items-center gap-1.5 font-mono text-[12px] text-primary hover:underline"
                >
                  <ActivityIcon className="size-3.5" aria-hidden="true" />
                  {shortHex(latest.chainTxHash)} on Etherscan ↗
                </a>
              )}
            </>
          ) : (
            <p className="text-sm text-muted-foreground">
              Nothing has been written to the blockchain yet.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
