"use client";

import { EntityAvatar } from "@/components/display/entity-avatar";
import { buttonVariants } from "@/components/ui/button";
import { StatusLabel } from "@/features/event/components/status-label";
import { EVENT_STATUS } from "@/features/event/constants";
import type { PublicEventReport } from "@/lib/api";
import { dateTimeFormat } from "@/lib/format";
import { TOKEN_SYMBOL } from "@/lib/token-amount";
import { cn } from "@/lib/utils";
import { ShieldCheckIcon } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { usePublicEventReport as usePublicEventReportQuery } from "../queries";
import {
  displayUnit,
  fmtCount,
  fmtHours,
  fmtPct,
  fmtQty,
  fmtSmall,
  fmtUsdc,
  kindLabel,
  share,
} from "../lib/numbers";
import {
  BarRows,
  Donut,
  EvidenceNote,
  Kpi,
  KpiRow,
  Panel,
  ReportMasthead,
  ReportState,
  Ring,
  tableCell,
  tableHead,
} from "./report-parts";

/** T1 /events/[eventId]/report: one event's public transparency report. */
export function PublicEventReportView() {
  const { eventId } = useParams<{ eventId: string }>();
  const report = usePublicEventReportQuery(eventId);
  return (
    <main className="mx-auto grid w-full max-w-7xl flex-1 content-start gap-7 px-5 pt-26 pb-16 print:pt-0">
      <ReportState
        query={report}
        notFound="There's no report for this event yet."
      >
        {() => <Body report={report.data!} />}
      </ReportState>
    </main>
  );
}

function Body({ report }: { report: PublicEventReport }) {
  const { event, money, aid, organizations, integrity } = report;
  const covered = money.covered === null ? null : money.covered * 100;
  const slices = [
    ...money.toOrganizations.map((o) => ({
      key: o.organization.id,
      label: o.organization.name,
      value: Number(o.donated),
      display: `${fmtUsdc(o.donated)} ${TOKEN_SYMBOL}`,
      href: `/organizations/${o.organization.id}`,
    })),
    ...(Number(money.toMembers.donated) > 0
      ? [
          {
            key: "members",
            label: `Members (${fmtSmall(money.toMembers.recipients)})`,
            value: Number(money.toMembers.donated),
            display: `${fmtUsdc(money.toMembers.donated)} ${TOKEN_SYMBOL}`,
          },
        ]
      : []),
  ];
  const recorded = share(integrity.anchored, integrity.publicRecords);

  return (
    <>
      <ReportMasthead
        back={{ href: `/events/${event.id}`, label: event.title }}
        eyebrow="Transparency report"
        title={event.title}
        asOf={report.asOf}
        meta={
          <>
            <StatusLabel
              status={EVENT_STATUS[event.status]}
              className="text-[13px]"
            />
            {event.lead && (
              <span className="inline-flex items-center gap-2">
                <EntityAvatar
                  url={event.lead.logoUrl}
                  id={event.lead.id}
                  name={event.lead.name}
                  size={20}
                  kind="organization"
                />
                Led by{" "}
                <Link
                  href={`/organizations/${event.lead.id}`}
                  className="font-semibold hover:underline"
                >
                  {event.lead.name}
                </Link>
              </span>
            )}
          </>
        }
      />

      <KpiRow>
        <Kpi
          label="Donated"
          value={fmtUsdc(money.donated)}
          unit={TOKEN_SYMBOL}
          hint={`from ${fmtCount(money.donations)} donations`}
        />
        <Kpi
          label="Funds targets covered"
          value={fmtPct(money.covered)}
          hint={`of ${fmtUsdc(money.fundsTarget)} ${TOKEN_SYMBOL} asked`}
        >
          <Ring value={covered ?? 0} />
        </Kpi>
        <Kpi
          label="Items fully met"
          value={fmtCount(aid.itemsMet)}
          unit={`of ${fmtCount(aid.items)}`}
        >
          <Ring value={share(aid.itemsMet, aid.items)} color="var(--chart-2)" />
        </Kpi>
        <Kpi
          label="Missions completed"
          value={fmtCount(aid.missionsCompleted)}
          hint={`${fmtCount(aid.proofPhotos)} photos, contributor-submitted`}
        />
      </KpiRow>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Money" sub="Who received donations in this event">
          <Donut
            slices={slices}
            center={fmtUsdc(money.donated)}
            centerLabel={TOKEN_SYMBOL}
            label={`Donations by recipient, ${fmtUsdc(money.donated)} ${TOKEN_SYMBOL} in all`}
          />
          <p className="text-xs text-muted-foreground">
            Every donation is on the{" "}
            <Link href="/transparency" className="text-primary hover:underline">
              Transparency
            </Link>{" "}
            ledger with its transaction.
          </p>
        </Panel>
        <Panel
          title="Aid delivered"
          sub="Delivered of requested, per kind of help"
        >
          <BarRows
            rows={aid.byCategory.map((c) => ({
              key: `${c.category.code}:${displayUnit(c.unit)}`,
              label: kindLabel(c.category, c.unit),
              parts: [
                {
                  value: share(c.delivered, c.requested),
                  color: "var(--chart-2)",
                },
              ],
              text: `${fmtQty(c.delivered)} of ${fmtQty(c.requested)} ${displayUnit(c.unit)}`,
            }))}
          />
          <dl className="flex flex-wrap gap-x-6 gap-y-1 border-t border-border pt-3 text-[13px]">
            <div className="flex gap-1.5">
              <dt className="font-mono">
                {fmtHours(aid.medianHoursToFirstDelivery)}
              </dt>
              <dd className="text-muted-foreground">
                median to first delivery
              </dd>
            </div>
            <div className="flex gap-1.5">
              <dt className="font-mono">{fmtSmall(aid.memberRequests)}</dt>
              <dd className="text-muted-foreground">member requests</dd>
            </div>
            <div className="flex gap-1.5">
              <dt className="font-mono">{fmtSmall(aid.volunteers)}</dt>
              <dd className="text-muted-foreground">volunteers</dd>
            </div>
          </dl>
        </Panel>
      </div>

      <section className="grid gap-3 break-inside-avoid">
        <h2 className="font-heading text-[1.75rem] leading-none font-extrabold uppercase">
          Organizations
        </h2>
        <div className="overflow-x-auto rounded-sm border border-border bg-card">
          <table className="w-full min-w-[640px] text-[13px]">
            <thead>
              <tr>
                <th className={tableHead}>Organization</th>
                <th className={tableHead}>Role</th>
                <th className={tableHead}>Stock delivered of declared</th>
                <th className={cn(tableHead, "text-right")}>Accepted</th>
                <th className={cn(tableHead, "text-right")}>Declined</th>
              </tr>
            </thead>
            <tbody>
              {organizations.map((o) => (
                <tr key={o.organization.id}>
                  <td className={tableCell}>
                    <Link
                      href={`/organizations/${o.organization.id}`}
                      className="inline-flex items-center gap-2 font-semibold hover:underline"
                    >
                      <EntityAvatar
                        url={o.organization.logoUrl}
                        id={o.organization.id}
                        name={o.organization.name}
                        size={22}
                        kind="organization"
                      />
                      {o.organization.name}
                    </Link>
                  </td>
                  <td className={tableCell}>
                    <span
                      className={cn(
                        "rounded-full border px-2 py-0.5 text-xs",
                        o.role === "LEAD"
                          ? "border-primary/60 text-primary"
                          : "border-border text-muted-foreground",
                      )}
                    >
                      {o.role === "LEAD" ? "Lead" : "Participant"}
                    </span>
                  </td>
                  <td className={cn(tableCell, "min-w-64")}>
                    <div className="grid gap-1.5">
                      {o.stock.length === 0 && (
                        <span className="text-muted-foreground">
                          No stock declared
                        </span>
                      )}
                      {o.stock.map((s) => (
                        <div
                          key={`${s.category.code}:${displayUnit(s.unit)}`}
                          className="grid gap-1"
                        >
                          <span className="flex justify-between gap-3 font-mono text-xs text-muted-foreground">
                            <span className="truncate">
                              {kindLabel(s.category, s.unit)}
                            </span>
                            <span className="shrink-0">
                              {fmtQty(s.delivered)} / {fmtQty(s.declared)}
                            </span>
                          </span>
                          <span className="flex h-1.5 overflow-hidden rounded-full bg-secondary">
                            <span
                              className="bg-chart-2"
                              style={{
                                width: `${share(s.delivered, s.declared)}%`,
                              }}
                            />
                          </span>
                        </div>
                      ))}
                    </div>
                  </td>
                  <td className={cn(tableCell, "text-right font-mono")}>
                    {o.proposalsAccepted}
                  </td>
                  <td className={cn(tableCell, "text-right font-mono")}>
                    {o.proposalsRejected}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="flex flex-wrap items-center gap-5 rounded-sm border border-border bg-card px-5 py-5 break-inside-avoid sm:px-6">
        <ShieldCheckIcon
          className="size-9 shrink-0 text-chart-2"
          strokeWidth={1.6}
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1 basis-80">
          <h2 className="font-heading text-2xl leading-none font-extrabold uppercase">
            Recorded on blockchain
          </h2>
          <p className="mt-1.5 text-[13px] text-muted-foreground">
            <span className="font-mono text-foreground">
              {fmtCount(integrity.anchored)} of{" "}
              {fmtCount(integrity.publicRecords)}
            </span>{" "}
            public records of this event
            {integrity.latestAnchor
              ? `; last written ${dateTimeFormat.format(new Date(integrity.latestAnchor.anchoredAt))}`
              : ""}
            . Anyone can check one without trusting Clarix.
          </p>
          <span className="mt-2.5 flex h-1.5 max-w-md overflow-hidden rounded-full bg-secondary">
            <span className="bg-chart-2" style={{ width: `${recorded}%` }} />
          </span>
        </div>
        <Link
          href="/transparency"
          className={cn(
            buttonVariants({ variant: "outline" }),
            "rounded-sm print:hidden",
          )}
        >
          Check records on Transparency
        </Link>
      </section>

      <EvidenceNote>
        Proof of delivery is submitted by the contributing organization and
        isn&apos;t independently checked. Cash-outs aren&apos;t split by event,
        and nothing here shows what was bought after a cash-out. Small groups of
        members show as &ldquo;fewer than 3&rdquo;. Figures refresh about once a
        minute.
      </EvidenceNote>
    </>
  );
}
