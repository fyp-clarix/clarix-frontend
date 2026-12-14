"use client";

import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StatusLabel } from "@/features/event/components/status-label";
import { EVENT_STATUS } from "@/features/event/constants";
import type { ContributionReport, InventoryReport } from "@/lib/api";
import { dateTimeFormat } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { PrinterIcon } from "lucide-react";
import { ListModal } from "@/components/display/list-modal";
import { useParams } from "next/navigation";
import { useState } from "react";
import { useOrgRole } from "../hooks/use-org-role";
import {
  displayUnit,
  fmtCount,
  fmtQty,
  kindLabel,
  share,
} from "../lib/numbers";
import { useContributionReport, useInventoryReport } from "../queries";
import {
  BarRows,
  Donut,
  Kpi,
  KpiRow,
  Panel,
  ReportState,
  StatusStrip,
  tableCell,
  tableHead,
} from "./report-parts";

type Tab = "contribution" | "inventory";

/** Workspace › Reports: R2 contribution (ORG_ADMIN, LEAD_COORDINATOR) and R3 inventory (every member). */
export function WorkspaceReportsView() {
  const { orgId } = useParams<{ orgId: string }>();
  const role = useOrgRole(orgId);
  const canContribution = role === "ORG_ADMIN" || role === "LEAD_COORDINATOR";
  const [picked, setPicked] = useState<Tab | null>(null);
  const tab: Tab = picked ?? (canContribution ? "contribution" : "inventory");

  return (
    <div className="grid content-start gap-6">
      <div className="flex flex-wrap items-end gap-3">
        <h1 className="mr-auto font-heading text-5xl leading-none font-extrabold text-foreground uppercase">
          Reports
        </h1>
        <Button
          variant="outline"
          className="rounded-sm print:hidden"
          onClick={() => window.print()}
        >
          <PrinterIcon aria-hidden="true" />
          Print
        </Button>
      </div>
      <Tabs
        value={tab}
        onValueChange={(v) => setPicked(v as Tab)}
        className="print:hidden"
      >
        <TabsList variant="line">
          {canContribution && (
            <TabsTrigger value="contribution">Contribution</TabsTrigger>
          )}
          <TabsTrigger value="inventory">Inventory</TabsTrigger>
        </TabsList>
      </Tabs>
      {tab === "contribution" && canContribution ? (
        <Contribution orgId={orgId} />
      ) : (
        <Inventory orgId={orgId} />
      )}
    </div>
  );
}

const AsOf = ({ at }: { at: string }) => (
  <p className="-mt-2 font-mono text-xs text-muted-foreground">
    As of {dateTimeFormat.format(new Date(at))}
  </p>
);

function Contribution({ orgId }: { orgId: string }) {
  const report = useContributionReport(orgId);
  return (
    <ReportState query={report} notFound="No report for this organization.">
      {() => <ContributionBody report={report.data!} />}
    </ReportState>
  );
}

function ContributionBody({ report }: { report: ContributionReport }) {
  const { totals, events } = report;
  const [opened, setOpened] = useState<EventRow | null>(null);
  return (
    <>
      <AsOf at={report.asOf} />
      <KpiRow min="11rem">
        <Kpi label="Events taken part in" value={fmtCount(totals.events)} />
        <Kpi
          label="Missions completed"
          value={fmtCount(totals.missionsCompleted)}
        />
        <Kpi
          label="Volunteers deployed"
          value={fmtCount(totals.volunteersDeployed)}
        />
        <Kpi
          label="Stock requests answered"
          value={fmtCount(totals.proposalsAnswered)}
        />
      </KpiRow>
      {events.length === 0 && (
        <p className="rounded-sm border border-dashed border-border px-5 py-10 text-center text-[13px] text-muted-foreground">
          Not part of any event yet.
        </p>
      )}
      <StockGiven events={events} />
      <section className="grid gap-3">
        <h2 className="font-heading text-[1.75rem] leading-none font-extrabold uppercase">
          By event
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {events.map((e) => {
            const m = e.missions;
            const total = m.COMPLETED + m.IN_PROGRESS + m.CREATED + m.CANCELLED;
            const pct = (n: number) => `${total ? (n / total) * 100 : 0}%`;
            return (
              <li key={e.event.id} className="grid">
                <button
                  type="button"
                  onClick={() => setOpened(e)}
                  aria-haspopup="dialog"
                  className="grid content-start gap-3 rounded-sm border border-border bg-card p-4 text-left transition-[border-color,transform] hover:-translate-y-0.5 hover:border-foreground/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                >
                  <span className="flex items-center justify-between gap-2">
                    <span
                      className={cn(
                        "rounded-full border px-2 py-0.5 text-[11px]",
                        e.role === "LEAD"
                          ? "border-primary/60 text-primary"
                          : "border-border text-muted-foreground",
                      )}
                    >
                      {e.role === "LEAD" ? "Lead" : "Participant"}
                    </span>
                    <StatusLabel
                      status={EVENT_STATUS[e.event.status]}
                      className="text-xs"
                    />
                  </span>
                  <span className="line-clamp-2 h-10 text-[15px] leading-tight font-semibold">
                    {e.event.title}
                  </span>
                  <span
                    className="flex h-2.5 overflow-hidden rounded-full bg-secondary"
                    role="img"
                    aria-label={`${m.COMPLETED} completed, ${m.IN_PROGRESS + m.CREATED} running, ${m.CANCELLED} cancelled`}
                  >
                    <span
                      className="h-full bg-chart-2"
                      style={{ width: pct(m.COMPLETED) }}
                    />
                    <span
                      className="h-full bg-chart-3"
                      style={{ width: pct(m.IN_PROGRESS + m.CREATED) }}
                    />
                    <span
                      className="h-full bg-destructive"
                      style={{ width: pct(m.CANCELLED) }}
                    />
                  </span>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {fmtCount(total)} missions ·{" "}
                    {fmtCount(e.volunteersDeployed)} volunteers
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <span className="flex flex-wrap gap-x-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span
              className="size-2.5 rounded-[2px] bg-chart-2"
              aria-hidden="true"
            />
            Completed
          </span>
          <span className="flex items-center gap-1.5">
            <span
              className="size-2.5 rounded-[2px] bg-chart-3"
              aria-hidden="true"
            />
            Running
          </span>
          <span className="flex items-center gap-1.5">
            <span
              className="size-2.5 rounded-[2px] bg-destructive"
              aria-hidden="true"
            />
            Cancelled
          </span>
        </span>
      </section>
      <ListModal
        open={opened !== null}
        onClose={() => setOpened(null)}
        title={opened?.event.title ?? ""}
      >
        {opened && <EventDetail e={opened} />}
      </ListModal>
    </>
  );
}

type EventRow = ContributionReport["events"][number];

/** One event's contribution in full, inside its window. */
function EventDetail({ e }: { e: EventRow }) {
  const p = e.proposals;
  const asked = p.PROPOSED + p.OWNER_ACCEPTED + p.OWNER_REJECTED + p.CANCELLED;
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)]">
      <div className="grid content-start gap-3">
        <p className="font-mono text-[11px] tracking-[0.14em] text-muted-foreground uppercase">
          Delivered of declared
        </p>
        <BarRows
          rows={e.stock.map((s) => ({
            key: `${s.category.code}:${displayUnit(s.unit)}`,
            label: kindLabel(s.category, s.unit),
            parts: [
              {
                value: share(s.delivered, s.declared),
                color: "var(--chart-2)",
              },
              {
                value: share(
                  Number(s.allocated) - Number(s.delivered),
                  s.declared,
                ),
                color: "var(--chart-3)",
              },
            ],
            text: `${fmtQty(s.delivered)} / ${fmtQty(s.declared)} · ${fmtQty(s.left)} left`,
          }))}
        />
      </div>
      <div className="grid content-start gap-3">
        <p className="font-mono text-[11px] tracking-[0.14em] text-muted-foreground uppercase">
          Stock requests
        </p>
        <Donut
          size={112}
          label="Stock requests by answer"
          center={fmtCount(asked)}
          slices={[
            {
              key: "acc",
              label: "Accepted",
              value: p.OWNER_ACCEPTED,
              display: String(p.OWNER_ACCEPTED),
              color: "var(--chart-2)",
            },
            {
              key: "rej",
              label: "Declined",
              value: p.OWNER_REJECTED,
              display: String(p.OWNER_REJECTED),
              color: "var(--destructive)",
            },
            {
              key: "wait",
              label: "Waiting",
              value: p.PROPOSED,
              display: String(p.PROPOSED),
              color: "var(--chart-1)",
            },
          ]}
        />
      </div>
      <div className="grid content-start gap-3">
        <p className="font-mono text-[11px] tracking-[0.14em] text-muted-foreground uppercase">
          Missions
        </p>
        <StatusStrip
          label="Missions by status"
          segments={[
            {
              key: "done",
              label: "Completed",
              value: e.missions.COMPLETED,
              color: "var(--chart-2)",
            },
            {
              key: "prog",
              label: "Running",
              value: e.missions.IN_PROGRESS + e.missions.CREATED,
              color: "var(--chart-3)",
            },
            {
              key: "can",
              label: "Cancelled",
              value: e.missions.CANCELLED,
              color: "var(--destructive)",
            },
          ]}
        />
        <p className="text-[13px]">
          <span className="font-mono">{fmtCount(e.volunteersDeployed)}</span>{" "}
          volunteers deployed
        </p>
      </div>
    </div>
  );
}

/** Stock given across every event, by kind: the six largest, the rest behind "Show all". */
function StockGiven({ events }: { events: EventRow[] }) {
  const [all, setAll] = useState(false);
  const kinds = new Map<
    string,
    { label: string; unit: string; delivered: number }
  >();
  for (const e of events)
    for (const s of e.stock) {
      const key = `${s.category.code}:${displayUnit(s.unit)}`;
      const kind = kinds.get(key) ?? {
        label: kindLabel(s.category, s.unit),
        unit: displayUnit(s.unit),
        delivered: 0,
      };
      kind.delivered += Number(s.delivered);
      kinds.set(key, kind);
    }
  const list = [...kinds.entries()]
    .filter(([, k]) => k.delivered > 0)
    .sort((a, b) => b[1].delivered - a[1].delivered);
  if (list.length === 0) return null;
  const rows = (items: typeof list) =>
    items.map(([key, k]) => {
      const max = Math.max(
        ...list
          .filter(([, o]) => o.unit === k.unit)
          .map(([, o]) => o.delivered),
        1e-9,
      );
      return {
        key,
        label: k.label,
        parts: [{ value: (k.delivered / max) * 100, color: "var(--chart-2)" }],
        text: `${fmtQty(String(k.delivered))} ${k.unit}`,
      };
    });
  return (
    <Panel
      title="Stock given"
      sub="Delivered through missions, across every event. Bars compare kinds that share a unit."
      action={
        list.length > 6 && (
          <ShowAll count={list.length} onOpen={() => setAll(true)} />
        )
      }
    >
      <BarRows rows={rows(list.slice(0, 6))} />
      <ListModal open={all} onClose={() => setAll(false)} title="Stock given">
        <BarRows rows={rows(list)} />
      </ListModal>
    </Panel>
  );
}

function ShowAll({
  count,
  expanded = false,
  onOpen,
}: {
  count: number;
  expanded?: boolean;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-expanded={expanded}
      className="text-[13px] text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground print:hidden"
    >
      {expanded ? "Show fewer" : `Show all ${count}`}
    </button>
  );
}

function Inventory({ orgId }: { orgId: string }) {
  const report = useInventoryReport(orgId);
  return (
    <ReportState query={report} notFound="No report for this organization.">
      {() => <InventoryBody report={report.data!} />}
    </ReportState>
  );
}

function InventoryBody({ report }: { report: InventoryReport }) {
  const { totals, belowAlertLevel, byCategory, movement } = report;
  const [open, setOpen] = useState<"low" | "kind" | "moved" | null>(null);
  return (
    <>
      <AsOf at={report.asOf} />
      <KpiRow min="11rem">
        <Kpi label="Stock rows" value={fmtCount(totals.rows)} />
        <Kpi
          label="Below alert level"
          value={fmtCount(totals.belowAlertLevel)}
          tone={totals.belowAlertLevel ? "destructive" : undefined}
        />
        <Kpi label="Places" value={fmtCount(totals.places)} />
      </KpiRow>

      <section className="grid gap-3 break-inside-avoid">
        <h2 className="font-heading text-[1.75rem] leading-none font-extrabold uppercase">
          Below alert level
        </h2>
        {belowAlertLevel.length ? (
          <>
            <div className="flex gap-4 overflow-x-auto rounded-sm border border-border bg-card p-4">
              {belowAlertLevel.slice(0, 8).map((r) => {
                // The alert level sits at half the tank, so stock below it reads at a glance.
                const fill = Math.min(
                  100,
                  (Number(r.available) /
                    Math.max(Number(r.lowStockThreshold) * 2, 1e-9)) *
                    100,
                );
                return (
                  <div
                    key={r.inventoryId}
                    className="grid w-20 shrink-0 justify-items-center gap-1.5 text-center"
                  >
                    <span className="font-mono text-[11px] tabular-nums">
                      {fmtQty(r.available)} {displayUnit(r.unit)}
                    </span>
                    <span
                      className="relative h-28 w-12 overflow-hidden rounded-t-lg rounded-b-sm border-2 border-input bg-muted"
                      aria-hidden="true"
                    >
                      <span
                        className={cn(
                          "absolute inset-x-0 bottom-0 opacity-85 motion-safe:animate-[tank-fill_900ms_ease-out]",
                          Number(r.available) > 0
                            ? "bg-[#b07a2a]"
                            : "bg-destructive",
                        )}
                        style={{ height: `${fill}%` }}
                      />
                      <span className="absolute -inset-x-0.5 bottom-1/2 border-t-2 border-dashed border-foreground" />
                    </span>
                    <span className="line-clamp-2 text-[11.5px] leading-tight">
                      {r.name}
                    </span>
                    <span className="sr-only">
                      at {r.place}, alert at {fmtQty(r.lowStockThreshold)}
                    </span>
                  </div>
                );
              })}
            </div>
            <span className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              The dashed line is each row&apos;s alert level.
              <ShowAll
                count={belowAlertLevel.length}
                onOpen={() => setOpen("low")}
              />
            </span>
            <ListModal
              open={open === "low"}
              onClose={() => setOpen(null)}
              title="Below alert level"
            >
              <div className="overflow-x-auto rounded-sm border border-border bg-card">
                <table className="w-full min-w-[600px] text-[13px]">
                  <thead>
                    <tr>
                      <th className={tableHead}>Stock</th>
                      <th className={tableHead}>Place</th>
                      <th className={tableHead}>
                        Available, against the alert level
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {belowAlertLevel.map((r) => {
                      // The alert level sits at two thirds of the bar, so stock below it reads at a glance.
                      const width = Math.min(
                        100,
                        (Number(r.available) /
                          Math.max(Number(r.lowStockThreshold), 1e-9)) *
                          66.7,
                      );
                      return (
                        <tr key={r.inventoryId}>
                          <td className={cn(tableCell, "font-semibold")}>
                            {r.name}
                          </td>
                          <td className={tableCell}>{r.place}</td>
                          <td className={cn(tableCell, "min-w-60")}>
                            <span className="relative block h-2.5 rounded-full bg-secondary">
                              <span
                                className="absolute inset-y-0 left-0 rounded-full bg-destructive"
                                style={{ width: `${width}%` }}
                              />
                              <span
                                className="absolute -inset-y-1 left-2/3 w-0.5 bg-foreground"
                                aria-hidden="true"
                              />
                            </span>
                            <span className="mt-1 block font-mono text-[11px] text-muted-foreground">
                              {fmtQty(r.available)} {displayUnit(r.unit)} ·
                              alert at {fmtQty(r.lowStockThreshold)}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </ListModal>
          </>
        ) : (
          <p className="rounded-sm border border-dashed border-border px-5 py-8 text-center text-[13px] text-muted-foreground">
            Nothing is below its alert level.
          </p>
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel
          title="Available by kind"
          action={
            byCategory.length > 8 && (
              <ShowAll
                count={byCategory.length}
                expanded={open === "kind"}
                onOpen={() => setOpen(open === "kind" ? null : "kind")}
              />
            )
          }
        >
          <BarRows
            rows={(open === "kind" ? byCategory : byCategory.slice(0, 8)).map(
              (c) => {
                const max = Math.max(
                  ...byCategory
                    .filter((o) => o.unit === c.unit)
                    .map((o) => Number(o.available)),
                  1e-9,
                );
                return {
                  key: `${c.category.code}:${displayUnit(c.unit)}`,
                  label: kindLabel(c.category, c.unit),
                  parts: [
                    {
                      value: (Number(c.available) / max) * 100,
                      color: "var(--chart-3)",
                    },
                  ],
                  text: `${fmtQty(c.available)} ${displayUnit(c.unit)}`,
                };
              },
            )}
          />
          <p className="text-xs text-muted-foreground">
            Bars compare kinds that share a unit.
          </p>
        </Panel>
        <Panel
          title="Where stock went"
          sub="The rows that moved most: on hand, promised to events, and delivered"
          action={
            movement.length > 6 && (
              <ShowAll
                count={movement.length}
                expanded={open === "moved"}
                onOpen={() => setOpen(open === "moved" ? null : "moved")}
              />
            )
          }
        >
          <BarRows
            legend={[
              { label: "On hand", color: "var(--chart-3)" },
              { label: "Promised to events", color: "var(--chart-1)" },
              { label: "Delivered", color: "var(--chart-2)" },
            ]}
            rows={[...movement]
              .sort(
                (x, y) =>
                  Number(y.inEventContributions) +
                  Number(y.deliveredThroughMissions) -
                  Number(x.inEventContributions) -
                  Number(x.deliveredThroughMissions),
              )
              .slice(0, open === "moved" ? movement.length : 6)
              .map((m) => {
                const total =
                  Number(m.available) +
                  Number(m.inEventContributions) +
                  Number(m.deliveredThroughMissions);
                return {
                  key: m.inventoryId,
                  label: m.name,
                  parts: [
                    {
                      value: share(m.available, total),
                      color: "var(--chart-3)",
                    },
                    {
                      value: share(m.inEventContributions, total),
                      color: "var(--chart-1)",
                    },
                    {
                      value: share(m.deliveredThroughMissions, total),
                      color: "var(--chart-2)",
                    },
                  ],
                  text: `${fmtQty(m.available)} · ${fmtQty(m.inEventContributions)} · ${fmtQty(m.deliveredThroughMissions)} ${displayUnit(m.unit)}`,
                };
              })}
          />
        </Panel>
      </div>
    </>
  );
}
