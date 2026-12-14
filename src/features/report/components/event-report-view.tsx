"use client";

import { OrgLink } from "@/components/display/org-link";
import { EntityAvatar } from "@/components/display/entity-avatar";
import { StatusLabel } from "@/features/event/components/status-label";
import { EVENT_STATUS } from "@/features/event/constants";
import type { EventReport } from "@/lib/api";
import { TOKEN_SYMBOL } from "@/lib/token-amount";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { useState } from "react";
import {
  displayUnit,
  fmtCount,
  fmtHours,
  fmtQty,
  fmtUsdc,
  kindLabel,
  share,
  waited,
} from "../lib/numbers";
import { useEventReport } from "../queries";
import {
  BarRows,
  Donut,
  Kpi,
  KpiRow,
  Panel,
  ReportMasthead,
  ReportState,
  Ring,
  StatusStrip,
  tableCell,
  tableHead,
} from "./report-parts";

/** R1: the lead's coordination picture of one event. orgId null reads it as the system admin. */
export function EventReportView({
  orgId,
  eventId,
  back,
}: {
  orgId: string | null;
  eventId: string;
  back: { href: string; label: string };
}) {
  const report = useEventReport(orgId, eventId);
  return (
    <div className="grid content-start gap-7 print:pt-0">
      <ReportState query={report} notFound="Event not found.">
        {() => <Body report={report.data!} back={back} />}
      </ReportState>
    </div>
  );
}

function Body({
  report,
  back,
}: {
  report: EventReport;
  back: { href: string; label: string };
}) {
  const [now] = useState(() => Date.now());
  const {
    event,
    requests,
    needs,
    funds,
    shortages,
    proposals,
    missions,
    volunteers,
    organizations,
    timing,
  } = report;
  const oldest = shortages.length
    ? Math.max(1, ...shortages.map((s) => now - Date.parse(s.waitingSince)))
    : 1;
  const totalRequests = requests.OPEN + requests.TARGET_MET;
  const sent =
    proposals.PROPOSED +
    proposals.OWNER_ACCEPTED +
    proposals.OWNER_REJECTED +
    proposals.CANCELLED;

  return (
    <>
      <ReportMasthead
        back={back}
        eyebrow="Event report"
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
                Led by <b className="font-semibold">{event.lead.name}</b>
              </span>
            )}
          </>
        }
      />

      <KpiRow>
        <Kpi
          label="Requests"
          value={fmtCount(requests.TARGET_MET)}
          unit={`met · ${fmtCount(requests.OPEN)} open`}
        >
          <Ring
            value={share(requests.TARGET_MET, totalRequests)}
            color="var(--chart-2)"
          />
        </Kpi>
        <Kpi
          label="Items still needing help"
          value={fmtCount(report.itemsStillNeeded)}
          tone={report.itemsStillNeeded ? "primary" : undefined}
        />
        <Kpi
          label="Missions in progress"
          value={fmtCount(missions.IN_PROGRESS)}
        />
        <Kpi
          label="Volunteers on missions"
          value={fmtCount(volunteers.accepted)}
          unit={`of ${fmtCount(volunteers.offered)} offered`}
        />
      </KpiRow>

      <Panel
        title="Needs by kind"
        sub="Completed and committed against what was asked"
      >
        <BarRows
          legend={[
            { label: "Completed", color: "var(--chart-2)" },
            { label: "Committed", color: "var(--chart-3)" },
            { label: "Still needed", color: "var(--primary)", outline: true },
          ]}
          rows={needs.map((n) => ({
            key: `${n.category.code}:${displayUnit(n.unit)}`,
            label: kindLabel(n.category, n.unit),
            outline: true,
            parts: [
              {
                value: share(n.completed, n.requested),
                color: "var(--chart-2)",
              },
              {
                value: share(n.committed, n.requested),
                color: "var(--chart-3)",
              },
            ],
            text: `${fmtQty(n.completed)} + ${fmtQty(n.committed)} of ${fmtQty(n.requested)} ${displayUnit(n.unit)}`,
          }))}
        />
        {Number(funds.target) > 0 && (
          <div className="grid gap-2 border-t border-border pt-4 sm:grid-cols-[minmax(0,11rem)_minmax(0,1fr)_minmax(0,14rem)] sm:items-center sm:gap-4">
            <span className="text-[13px] font-medium">Funds</span>
            <span className="flex h-2.5 overflow-hidden rounded-full bg-secondary">
              <span
                className="bg-primary"
                style={{ width: `${share(funds.donated, funds.target)}%` }}
              />
            </span>
            <span className="font-mono text-xs text-muted-foreground sm:text-right">
              {fmtUsdc(funds.donated)} of {fmtUsdc(funds.target)} {TOKEN_SYMBOL}{" "}
              · {fmtCount(funds.donations)} donations
            </span>
          </div>
        )}
      </Panel>

      <section className="grid gap-3 break-inside-avoid">
        <h2 className="font-heading text-[1.75rem] leading-none font-extrabold uppercase">
          Shortages{" "}
          <span className="font-mono text-[13px] font-normal text-muted-foreground normal-case">
            oldest first
          </span>
        </h2>
        {shortages.length ? (
          <div className="overflow-x-auto rounded-sm border border-border bg-card">
            <table className="w-full min-w-[640px] text-[13px]">
              <thead>
                <tr>
                  <th className={tableHead}>Item</th>
                  <th className={tableHead}>Request · place</th>
                  <th className={cn(tableHead, "text-right")}>Still needed</th>
                  <th className={tableHead}>Waiting</th>
                </tr>
              </thead>
              <tbody>
                {shortages.map((s) => (
                  <tr key={s.itemId}>
                    <td className={tableCell}>
                      <Link
                        href={`/requests/${s.requestId}`}
                        className="font-semibold hover:underline"
                      >
                        {s.itemDescription}
                      </Link>
                      <span className="block text-xs text-muted-foreground">
                        {s.category.name}
                      </span>
                    </td>
                    <td className={tableCell}>
                      <span className="block">{s.requestTitle}</span>
                      <span className="block text-xs text-muted-foreground">
                        {s.place}
                      </span>
                    </td>
                    <td
                      className={cn(
                        tableCell,
                        "text-right font-mono whitespace-nowrap text-primary",
                      )}
                    >
                      {fmtQty(s.stillNeeded)} {displayUnit(s.unit)}
                    </td>
                    <td className={tableCell}>
                      <span className="flex items-center gap-2.5">
                        <span
                          className="h-1.5 rounded-full bg-destructive/80"
                          style={{
                            width: `${Math.max(6, ((now - Date.parse(s.waitingSince)) / oldest) * 110)}px`,
                          }}
                          aria-hidden="true"
                        />
                        <span className="font-mono text-xs whitespace-nowrap text-muted-foreground">
                          {waited(s.waitingSince, now)}
                        </span>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="rounded-sm border border-dashed border-border px-5 py-8 text-center text-[13px] text-muted-foreground">
            Nothing is waiting for help.
          </p>
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel
          title="Stock requests"
          sub="Your asks to stock owners, by answer"
        >
          <Donut
            label="Stock requests by answer"
            center={fmtCount(sent)}
            centerLabel="sent"
            size={150}
            slices={[
              {
                key: "accepted",
                label: "Accepted",
                value: proposals.OWNER_ACCEPTED,
                display: String(proposals.OWNER_ACCEPTED),
                color: "var(--chart-2)",
              },
              {
                key: "waiting",
                label: "Waiting for the owner",
                value: proposals.PROPOSED,
                display: String(proposals.PROPOSED),
                color: "var(--chart-1)",
              },
              {
                key: "rejected",
                label: "Declined",
                value: proposals.OWNER_REJECTED,
                display: String(proposals.OWNER_REJECTED),
                color: "var(--destructive)",
              },
              {
                key: "withdrawn",
                label: "Withdrawn",
                value: proposals.CANCELLED,
                display: String(proposals.CANCELLED),
                color: "var(--chart-5)",
              },
            ]}
          />
        </Panel>
        <Panel title="Missions">
          <StatusStrip
            label="Missions by status"
            segments={[
              {
                key: "created",
                label: "Waiting for volunteers",
                value: missions.CREATED,
                color: "var(--chart-5)",
              },
              {
                key: "progress",
                label: "In progress",
                value: missions.IN_PROGRESS,
                color: "var(--chart-3)",
              },
              {
                key: "done",
                label: "Completed",
                value: missions.COMPLETED,
                color: "var(--chart-2)",
              },
              {
                key: "cancelled",
                label: "Cancelled",
                value: missions.CANCELLED,
                color: "var(--destructive)",
              },
            ]}
          />
          <dl className="grid grid-cols-2 gap-3 border-t border-border pt-4">
            <div>
              <dt className="font-mono text-[11px] tracking-[0.14em] text-muted-foreground uppercase">
                To first commitment
              </dt>
              <dd className="mt-1 font-heading text-3xl leading-none font-extrabold">
                {fmtHours(timing.medianHoursToFirstCommitment)}
              </dd>
            </div>
            <div>
              <dt className="font-mono text-[11px] tracking-[0.14em] text-muted-foreground uppercase">
                To first completion
              </dt>
              <dd className="mt-1 font-heading text-3xl leading-none font-extrabold">
                {fmtHours(timing.medianHoursToFirstCompletion)}
              </dd>
            </div>
          </dl>
          <p className="text-xs text-muted-foreground">
            Medians across the event&apos;s items.
          </p>
        </Panel>
      </div>

      <section className="grid gap-3 break-inside-avoid">
        <h2 className="font-heading text-[1.75rem] leading-none font-extrabold uppercase">
          Organizations&apos; stock
        </h2>
        <div className="overflow-x-auto rounded-sm border border-border bg-card">
          <table className="w-full min-w-[680px] text-[13px]">
            <thead>
              <tr>
                <th className={tableHead}>Organization</th>
                <th className={tableHead}>Kind</th>
                <th className={tableHead}>Declared → allocated → delivered</th>
                <th className={cn(tableHead, "text-right")}>Left</th>
              </tr>
            </thead>
            <tbody>
              {organizations.flatMap((o) =>
                (o.stock.length ? o.stock : [null]).map((s, i) => (
                  <tr
                    key={`${o.organization.id}:${s ? `${s.category.code}:${displayUnit(s.unit)}` : "none"}`}
                  >
                    <td className={cn(tableCell, i > 0 && "border-t-0")}>
                      {i === 0 && (
                        <span className="inline-flex items-center gap-2 font-semibold">
                          <OrgLink id={o.organization.id}>
                            <EntityAvatar
                              url={o.organization.logoUrl}
                              id={o.organization.id}
                              name={o.organization.name}
                              size={20}
                              kind="organization"
                            />
                            {o.organization.name}
                          </OrgLink>
                          {o.role === "LEAD" && (
                            <span className="rounded-full border border-primary/60 px-1.5 text-[10.5px] font-normal text-primary">
                              Lead
                            </span>
                          )}
                        </span>
                      )}
                    </td>
                    {s ? (
                      <>
                        <td className={cn(tableCell, i > 0 && "border-t-0")}>
                          {kindLabel(s.category, s.unit)}
                        </td>
                        <td
                          className={cn(
                            tableCell,
                            "min-w-60",
                            i > 0 && "border-t-0",
                          )}
                        >
                          <span className="relative block h-3 overflow-hidden rounded-[3px] bg-secondary">
                            <span
                              className="absolute inset-y-0 left-0 bg-chart-3/55"
                              style={{
                                width: `${share(s.allocated, s.declared)}%`,
                              }}
                            />
                            <span
                              className="absolute inset-y-0 left-0 bg-chart-2"
                              style={{
                                width: `${share(s.delivered, s.declared)}%`,
                              }}
                            />
                          </span>
                          <span className="mt-1 block font-mono text-[11px] text-muted-foreground">
                            {fmtQty(s.declared)} → {fmtQty(s.allocated)} →{" "}
                            {fmtQty(s.delivered)}
                          </span>
                        </td>
                        <td
                          className={cn(
                            tableCell,
                            "text-right font-mono",
                            i > 0 && "border-t-0",
                          )}
                        >
                          {fmtQty(s.left)}
                        </td>
                      </>
                    ) : (
                      <td
                        className={cn(tableCell, "text-muted-foreground")}
                        colSpan={3}
                      >
                        No stock declared
                      </td>
                    )}
                  </tr>
                )),
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
