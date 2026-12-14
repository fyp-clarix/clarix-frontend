"use client";

import { EntityAvatar } from "@/components/display/entity-avatar";
import { StatusLabel } from "@/features/event/components/status-label";
import { EVENT_STATUS } from "@/features/event/constants";
import type { OrganizationProfile } from "@/lib/api";
import { addressUrl, shortHex } from "@/lib/etherscan";
import { dateFormat, dateTimeFormat } from "@/lib/format";
import { TOKEN_SYMBOL } from "@/lib/token-amount";
import { cn } from "@/lib/utils";
import { BadgeCheckIcon } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  displayUnit,
  fmtCount,
  fmtHours,
  fmtPct,
  fmtQty,
  fmtUsdc,
  kindLabel,
  share,
} from "../lib/numbers";
import { useOrganizationProfile } from "../queries";
import { OrganizationActivity } from "./organization-activity";
import {
  BarRows,
  EvidenceNote,
  Kpi,
  KpiRow,
  Panel,
  ReportMasthead,
  ReportState,
  Ring,
} from "./report-parts";

const TYPE_LABEL: Record<OrganizationProfile["organization"]["type"], string> =
  { NGO: "NGO", GOVERNMENT_AGENCY: "Government agency" };

/** T2 /organizations/[orgId]: a verified organization's public track record. */
export function OrganizationProfileView() {
  const { orgId } = useParams<{ orgId: string }>();
  const profile = useOrganizationProfile(orgId);
  return (
    <main className="mx-auto grid w-full max-w-7xl flex-1 content-start gap-7 px-5 pt-26 pb-16 print:pt-0">
      <ReportState
        query={profile}
        notFound="This organization isn't on Clarix, or isn't verified yet."
      >
        {() => <Body profile={profile.data!} />}
      </ReportState>
    </main>
  );
}

function Body({ profile }: { profile: OrganizationProfile }) {
  const { organization: org, totals, stock, funds, events } = profile;
  const cancelled =
    totals.cancellationRate === null ? 0 : totals.cancellationRate * 100;
  // One bar per kind, as the share of what was declared: kinds of different units are never added together.
  const columns = stock
    .map((s) => ({
      kind: kindLabel(s.category, s.unit),
      delivered: share(s.delivered, s.declared),
      text: `${fmtQty(s.delivered)} of ${fmtQty(s.declared)} ${displayUnit(s.unit)}`,
    }))
    .sort((a, b) => b.delivered - a.delivered);
  const held = funds.heldOnChain;
  const total = Number(funds.cashedOut) + Number(held ?? 0);

  return (
    <>
      <ReportMasthead
        back={{ href: "/organizations", label: "Organizations" }}
        eyebrow={`${TYPE_LABEL[org.type]} · Organization profile`}
        title={org.name}
        asOf={profile.asOf}
        leading={
          <EntityAvatar
            url={org.logoUrl}
            id={org.id}
            name={org.name}
            size={88}
            kind="organization"
          />
        }
        meta={
          <>
            {org.verifiedAt && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-chart-2/50 px-2 py-0.5 text-xs text-chart-2">
                <BadgeCheckIcon className="size-3.5" aria-hidden="true" />
                Verified {dateFormat.format(new Date(org.verifiedAt))}
              </span>
            )}
            {profile.lastActivityAt && (
              <span className="text-muted-foreground">
                Last active{" "}
                {dateTimeFormat.format(new Date(profile.lastActivityAt))}
              </span>
            )}
          </>
        }
      />

      <KpiRow min="11rem">
        {/* The wallet's balance is public on Sepolia anyway, so it leads the figures. */}
        <Kpi
          label="Wallet balance"
          value={held === null ? "—" : fmtUsdc(held)}
          unit={TOKEN_SYMBOL}
          hint={
            held === null
              ? "can't read Sepolia right now"
              : `${fmtUsdc(funds.donationsReceived)} received · ${fmtUsdc(funds.cashedOut)} cashed out`
          }
          tone="primary"
        />
        <Kpi label="Events led" value={fmtCount(totals.eventsLed)} />
        <Kpi label="Events joined" value={fmtCount(totals.eventsJoined)} />
        <Kpi
          label="Missions completed"
          value={fmtCount(totals.missionsCompleted)}
        />
        <Kpi
          label="Cancelled"
          value={fmtPct(totals.cancellationRate)}
          hint={`${fmtCount(totals.missionsCancelled)} of ${fmtCount(totals.missionsCompleted + totals.missionsCancelled)} missions`}
        >
          <Ring value={cancelled} size={52} color="var(--destructive)" />
        </Kpi>
        <Kpi
          label="Answers in"
          value={fmtHours(totals.medianHoursToAnswerProposal)}
          hint="median, to a request for its stock"
        />
      </KpiRow>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel
          title="Declared and delivered"
          sub="How much of the stock it offered to events reached people"
        >
          <BarRows
            rows={columns.map((c) => ({
              key: c.kind,
              label: c.kind,
              parts: [{ value: c.delivered, color: "var(--chart-2)" }],
              text: c.text,
            }))}
          />
        </Panel>

        <Panel
          title="Funds"
          sub="Donations to its wallet, and where they are now"
        >
          <p>
            <span className="font-heading text-5xl leading-none font-extrabold tabular-nums">
              {fmtUsdc(funds.donationsReceived)}
            </span>
            <span className="ml-2 font-mono text-[13px] text-muted-foreground">
              {TOKEN_SYMBOL} received · {fmtCount(funds.donations)} donations
            </span>
          </p>
          <div
            className="flex h-5 overflow-hidden rounded-sm bg-secondary"
            role="img"
            aria-label={`Cashed out ${fmtUsdc(funds.cashedOut)}, held ${held === null ? "unknown" : fmtUsdc(held)} ${TOKEN_SYMBOL}`}
          >
            <span
              className="bg-chart-3"
              style={{ width: `${share(funds.cashedOut, total)}%` }}
            />
            <span
              className="bg-chart-1"
              style={{ width: `${held === null ? 0 : share(held, total)}%` }}
            />
          </div>
          <dl className="flex flex-wrap justify-between gap-3 text-[13px]">
            <div className="flex items-center gap-2">
              <span
                className="size-2.5 rounded-[3px] bg-chart-3"
                aria-hidden="true"
              />
              <dt>Cashed out</dt>
              <dd className="font-mono">{fmtUsdc(funds.cashedOut)}</dd>
            </div>
            <div className="flex items-center gap-2">
              <span
                className="size-2.5 rounded-[3px] bg-chart-1"
                aria-hidden="true"
              />
              <dt>Held now</dt>
              <dd className="font-mono">
                {held === null ? "can't read right now" : fmtUsdc(held)}
              </dd>
            </div>
          </dl>
          {funds.walletAddress && (
            <p className="flex flex-wrap items-center gap-2 border-t border-border pt-3 text-[13px]">
              <span className="text-muted-foreground">Wallet</span>
              <span className="font-mono">{shortHex(funds.walletAddress)}</span>
              <a
                href={addressUrl(funds.walletAddress)}
                target="_blank"
                rel="noreferrer"
                className="text-primary hover:underline"
              >
                See it on Etherscan ↗
              </a>
            </p>
          )}
          <EvidenceNote>
            Shows what was received and cashed out, not what was bought with it.
          </EvidenceNote>
        </Panel>
      </div>

      <OrganizationActivity orgId={org.id} />

      <section className="grid gap-3">
        <h2 className="font-heading text-[1.75rem] leading-none font-extrabold uppercase">
          Events
        </h2>
        {events.length ? (
          <ul
            className="grid gap-3"
            style={{
              gridTemplateColumns:
                "repeat(auto-fill, minmax(min(16rem, 100%), 1fr))",
            }}
          >
            {events.map((e) => (
              <li
                key={e.id}
                className="grid content-start gap-2 rounded-sm border border-border bg-card px-4 py-4 break-inside-avoid"
              >
                <span className="flex flex-wrap items-center gap-2">
                  <span
                    className={cn(
                      "rounded-full border px-2 py-0.5 text-xs",
                      e.role === "LEAD"
                        ? "border-primary/60 text-primary"
                        : "border-border text-muted-foreground",
                    )}
                  >
                    {e.role === "LEAD" ? "Lead" : "Participant"}
                  </span>
                  <StatusLabel
                    status={EVENT_STATUS[e.status]}
                    className="text-xs"
                  />
                </span>
                <Link
                  href={`/events/${e.id}`}
                  className="font-semibold hover:underline"
                >
                  {e.title}
                </Link>
                {e.status !== "AWAITING_LEAD" && (
                  <Link
                    href={`/events/${e.id}/report`}
                    className="text-xs text-primary hover:underline print:hidden"
                  >
                    Transparency report →
                  </Link>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[13px] text-muted-foreground">
            No public events yet.
          </p>
        )}
      </section>
    </>
  );
}
