"use client";

import { EntityAvatar } from "@/components/display/entity-avatar";
import { Pager } from "@/components/table/pager";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusLabel } from "@/features/event/components/status-label";
import { EVENT_STATUS } from "@/features/event/constants";
import { ItemProgress } from "@/features/request/components/item-progress";
import { usePublicEvent } from "@/features/request/queries";
import type {
  PublicEventDetail,
  PublicEventReport,
  PublicRequest,
} from "@/lib/api";
import { dateTimeFormat, requestRef } from "@/lib/format";
import { TOKEN_SYMBOL } from "@/lib/token-amount";
import { cn } from "@/lib/utils";
import { CheckIcon, MapPinIcon } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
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
  EvidenceNote,
  Kpi,
  KpiRow,
  Panel,
  ReportMasthead,
  ReportState,
  Ring,
  sectionTitle,
} from "./report-parts";
import { PublicActivity } from "./organization-activity";

const REQUESTS_PER_PAGE = 6;

/**
 * T1 /events/[eventId]/report: one event's public transparency report, redesigned 2026-12-14 around one question,
 * "was the need met, and can I check it?": the headline figures, then every request asked vs delivered, where the money
 * went, who delivered, and the event's own public record, each line checkable against the blockchain here.
 */
export function PublicEventReportView() {
  const { eventId } = useParams<{ eventId: string }>();
  const report = usePublicEventReportQuery(eventId);
  return (
    <main className="mx-auto grid w-full max-w-7xl flex-1 content-start gap-8 px-5 pt-26 pb-16 print:pt-0">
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
  const needs = usePublicEvent(event.id);
  const met = share(aid.itemsMet, aid.items);
  const sealed = share(integrity.anchored, integrity.publicRecords);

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

      {/* The answer first, in words; the figures below back it up. */}
      <section aria-label="Summary" className="grid gap-4">
        <p className="max-w-[60ch] text-xl leading-snug text-foreground sm:text-2xl">
          <strong className="font-semibold">
            {fmtCount(aid.itemsMet)} of {fmtCount(aid.items)}
          </strong>{" "}
          requested items are fully met.{" "}
          <strong className="font-semibold">
            {fmtUsdc(money.donated)} {TOKEN_SYMBOL}
          </strong>{" "}
          was donated, and{" "}
          <strong className="font-semibold">
            {fmtCount(aid.missionsCompleted)}
          </strong>{" "}
          {aid.missionsCompleted === 1 ? "delivery was" : "deliveries were"}{" "}
          completed.
        </p>
        <KpiRow>
          <Kpi
            label="Needs met"
            value={`${Math.round(met)}%`}
            hint={`${fmtCount(aid.itemsMet)} of ${fmtCount(aid.items)} items`}
          >
            <Ring value={met} color="var(--chart-2)" />
          </Kpi>
          <Kpi
            label="Donated"
            value={fmtUsdc(money.donated)}
            unit={TOKEN_SYMBOL}
            hint={`${fmtPct(money.covered)} of ${fmtUsdc(money.fundsTarget)} asked · ${fmtCount(money.donations)} donations`}
          />
          <Kpi
            label="Deliveries completed"
            value={fmtCount(aid.missionsCompleted)}
            hint={`${fmtHours(aid.medianHoursToFirstDelivery)} median to the first · ${fmtCount(aid.proofPhotos)} proof photos`}
          />
        </KpiRow>
        <EvidenceNote>
          A delivery counts as completed when the contributing organization
          submits photo proof. Clarix doesn&apos;t check that proof
          independently.
        </EvidenceNote>
      </section>

      <RequestsSection needs={needs.data} loading={needs.isLoading} />

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel
          title="Where the money went"
          sub="Donations by who received them"
        >
          <BarRows
            rows={[
              ...money.toOrganizations.map((o) => ({
                key: o.organization.id,
                label: o.organization.name,
                parts: [
                  {
                    value: share(o.donated, money.donated),
                    color: "var(--chart-1)",
                  },
                ],
                text: `${fmtUsdc(o.donated)} ${TOKEN_SYMBOL}`,
              })),
              ...(Number(money.toMembers.donated) > 0
                ? [
                    {
                      key: "members",
                      label: `Members (${fmtSmall(money.toMembers.recipients)})`,
                      parts: [
                        {
                          value: share(money.toMembers.donated, money.donated),
                          color: "var(--chart-1)",
                        },
                      ],
                      text: `${fmtUsdc(money.toMembers.donated)} ${TOKEN_SYMBOL}`,
                    },
                  ]
                : []),
            ]}
          />
          {Number(money.donated) === 0 && (
            <p className="text-sm text-muted-foreground">
              No donations yet.
            </p>
          )}
          <EvidenceNote>
            Each donation is a blockchain transfer to the recipient&apos;s
            wallet, listed below. What a recipient buys after cashing out
            isn&apos;t shown, and cash-outs aren&apos;t split by event. Fewer
            than 3 members show as &ldquo;fewer than 3&rdquo;.
          </EvidenceNote>
        </Panel>

        <Panel title="Aid delivered" sub="Delivered of requested, per kind">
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
          <p className="text-[13px] text-muted-foreground">
            {fmtSmall(aid.memberRequests)} member requests ·{" "}
            {fmtSmall(aid.volunteers)} volunteers
          </p>
        </Panel>
      </div>

      <section className="grid gap-3 break-inside-avoid">
        <div>
          <h2 className={sectionTitle}>Who delivered</h2>
          <p className="mt-1.5 text-[13px] text-muted-foreground">
            Organizations taking part, and what they have delivered so far.
          </p>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {organizations.map((o) => {
            const delivered = o.stock.filter((s) => Number(s.delivered) > 0);
            return (
              <li
                key={o.organization.id}
                className="grid content-start gap-2 rounded-sm border border-border bg-card px-4 py-3.5"
              >
                <Link
                  href={`/organizations/${o.organization.id}`}
                  className="flex min-w-0 items-center gap-2 font-semibold hover:underline"
                >
                  <EntityAvatar
                    url={o.organization.logoUrl}
                    id={o.organization.id}
                    name={o.organization.name}
                    size={22}
                    kind="organization"
                  />
                  <span className="truncate">{o.organization.name}</span>
                  {o.role === "LEAD" && (
                    <span className="shrink-0 rounded-full border border-primary/60 px-2 py-0.5 text-[11px] font-normal text-primary">
                      Lead
                    </span>
                  )}
                </Link>
                {delivered.length ? (
                  <ul className="grid gap-0.5 font-mono text-xs text-muted-foreground">
                    {delivered.map((s) => (
                      <li
                        key={`${s.category.code}:${displayUnit(s.unit)}`}
                        className="flex justify-between gap-3"
                      >
                        <span className="truncate">
                          {kindLabel(s.category, s.unit)}
                        </span>
                        <span className="shrink-0 text-foreground">
                          {fmtQty(s.delivered)} {displayUnit(s.unit)}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Nothing delivered yet.
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <PublicActivity
        filter={{ eventId: event.id }}
        title="Check the record"
        sub="Every donation, committed portion and delivery in this event. Press Check on a line to verify it against the Sepolia blockchain in your browser, without trusting Clarix."
        headerExtra={
          <div className="mt-1 grid max-w-md gap-1.5">
            <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
              {fmtCount(integrity.anchored)} of{" "}
              {fmtCount(integrity.publicRecords)} records sealed on the
              blockchain
              {integrity.latestAnchor &&
                `, last ${dateTimeFormat.format(new Date(integrity.latestAnchor.anchoredAt))}`}
            </span>
            <span className="flex h-1.5 overflow-hidden rounded-full bg-secondary">
              <span className="bg-chart-2" style={{ width: `${sealed}%` }} />
            </span>
          </div>
        }
      />

      <EvidenceNote>Figures refresh about once a minute.</EvidenceNote>
    </>
  );
}

/** Open requests first, then met ones; newest first within each. */
const byNeed = (a: PublicRequest, b: PublicRequest) =>
  Number(a.status === "TARGET_MET") - Number(b.status === "TARGET_MET") ||
  b.createdAt.localeCompare(a.createdAt);

/** Every request in the event: what it asked for, and how much has been delivered or is on the way. */
function RequestsSection({
  needs,
  loading,
}: {
  needs: PublicEventDetail | undefined;
  loading: boolean;
}) {
  const [page, setPage] = useState(1);
  const requests = (needs?.requests ?? []).toSorted(byNeed);
  const pages = Math.max(1, Math.ceil(requests.length / REQUESTS_PER_PAGE));
  const current = Math.min(page, pages);
  const shown = requests.slice(
    (current - 1) * REQUESTS_PER_PAGE,
    current * REQUESTS_PER_PAGE,
  );

  return (
    <section aria-labelledby="report-requests" className="grid gap-3">
      <div>
        <h2 id="report-requests" className={sectionTitle}>
          Requests
        </h2>
        <p className="mt-1.5 text-[13px] text-muted-foreground">
          What each request asked for, what has been delivered (solid) and
          what is on the way (light).
        </p>
      </div>
      {loading ? (
        <div className="grid gap-2" aria-busy="true">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : !requests.length ? (
        <p className="rounded-sm border border-dashed border-border px-5 py-8 text-center text-sm text-muted-foreground">
          No requests in this event yet.
        </p>
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {shown.map((r) => (
            <RequestCard key={r.id} request={r} eventId={needs!.event.id} />
          ))}
        </ul>
      )}
      {requests.length > REQUESTS_PER_PAGE && (
        <Pager
          page={current}
          pageSize={REQUESTS_PER_PAGE}
          total={requests.length}
          onPage={setPage}
        />
      )}
    </section>
  );
}

function RequestCard({
  request,
  eventId,
}: {
  request: PublicRequest;
  eventId: string;
}) {
  const items = request.items.filter((i) => i.status !== "CLOSED");
  const met = request.status === "TARGET_MET";
  return (
    <li className="grid content-start gap-3 rounded-sm border border-border bg-card px-4 py-3.5 break-inside-avoid">
      <div className="flex items-start justify-between gap-3">
        <div className="grid min-w-0 gap-0.5">
          <Link
            href={`/events/${eventId}?request=${request.id}`}
            className="truncate font-semibold text-foreground underline-offset-4 hover:underline"
          >
            <span className="mr-2 font-mono text-[11px] font-normal text-muted-foreground tabular-nums">
              {requestRef(request.id)}
            </span>
            {request.title}
          </Link>
          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
            <MapPinIcon className="size-3" aria-hidden="true" />
            {request.location.area ?? request.location.name}
          </span>
        </div>
        <span
          className={cn(
            "inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[11px]",
            met
              ? "border-chart-2/60 text-chart-2"
              : "border-border text-muted-foreground",
          )}
        >
          {met && <CheckIcon className="size-3" aria-hidden="true" />}
          {met ? "Met" : "Open"}
        </span>
      </div>
      <ul className="grid gap-2.5">
        {items.map((item) => (
          <li key={item.id} className="grid gap-1">
            <span className="text-[13px] text-foreground">
              {item.description}
            </span>
            <ItemProgress
              progress={item.progress}
              target={item.targetQuantity}
              unit={item.unit}
            />
          </li>
        ))}
      </ul>
    </li>
  );
}
