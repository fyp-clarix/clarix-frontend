"use client";

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Button } from "@/components/ui/button";
import type { StatementEntry, StatementKind, WalletStatement } from "@/lib/api";
import { dateFormat, dateTimeFormat } from "@/lib/format";
import { shortHex, txUrl } from "@/lib/etherscan";
import { formatAmount, TOKEN_SYMBOL } from "@/lib/token-amount";
import { cn } from "@/lib/utils";
import { PrinterIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Bar, BarChart, CartesianGrid, ReferenceLine, XAxis } from "recharts";
import { fmtCount, fmtUsdc } from "../lib/numbers";
import { useStatement } from "../queries";
import {
  Donut,
  EvidenceNote,
  Panel,
  ReportState,
  tableCell,
  tableHead,
} from "./report-parts";

// R4: everything that moved through a wallet, from the Statement tab of /wallet or the organization's wallet. Wording
// follows the S6 rule: no provider name, test token or simulation label on screen.

const KINDS: {
  kind: StatementKind;
  label: string;
  color: string;
  sign: "+" | "−";
}[] = [
  {
    kind: "ADD_FUNDS",
    label: "Added funds",
    color: "var(--chart-1)",
    sign: "+",
  },
  {
    kind: "DONATION_RECEIVED",
    label: "Donations received",
    color: "var(--chart-2)",
    sign: "+",
  },
  {
    kind: "DONATION_GIVEN",
    label: "Donations given",
    color: "var(--chart-4)",
    sign: "−",
  },
  {
    kind: "WITHDRAWAL",
    label: "Withdrawn",
    color: "var(--chart-3)",
    sign: "−",
  },
];
const ENTRY_LABEL: Record<StatementKind, string> = {
  ADD_FUNDS: "Add funds",
  DONATION_RECEIVED: "Donation received",
  DONATION_GIVEN: "Donation given",
  WITHDRAWAL: "Withdraw",
};
const weekConfig = {
  in: { label: "In", color: "var(--chart-2)" },
  out: { label: "Out", color: "var(--chart-4)" },
} satisfies ChartConfig;
const WEEKS = 8;
const WEEK = 7 * 86_400_000;

function statusLabel(e: StatementEntry) {
  if (e.status === "CONFIRMED")
    return e.kind === "WITHDRAWAL"
      ? "Paid out"
      : e.kind === "ADD_FUNDS"
        ? "Completed"
        : "Confirmed";
  return (
    e.status.charAt(0) + e.status.slice(1).toLowerCase().replaceAll("_", " ")
  );
}

function counterpart(e: StatementEntry) {
  if (e.donation)
    return (
      <>
        {e.donation.itemDescription} ·{" "}
        <Link
          href={`/requests/${e.donation.requestId}`}
          className="hover:underline"
        >
          {e.donation.requestTitle}
        </Link>
      </>
    );
  const fiat = e.fiat?.amount
    ? `${e.fiat.currency} ${formatAmount(e.fiat.amount)}`
    : null;
  if (e.kind === "WITHDRAWAL") return fiat ? `Paid out ${fiat}` : "Bank payout";
  return fiat ?? "Card payment";
}

/** Money in and out per week, for the last eight weeks (today last). */
function byWeek(entries: StatementEntry[], now: number) {
  const weeks = Array.from({ length: WEEKS }, (_, i) => ({
    start: now - (WEEKS - i) * WEEK,
    in: 0,
    out: 0,
  }));
  for (const e of entries) {
    if (!e.tokenAmount) continue;
    const i = WEEKS - 1 - Math.floor((now - Date.parse(e.at)) / WEEK);
    if (i < 0 || i >= WEEKS) continue;
    if (e.direction === "IN") weeks[i].in += Number(e.tokenAmount);
    else weeks[i].out -= Number(e.tokenAmount);
  }
  return weeks.map((w) => ({
    ...w,
    label: new Intl.DateTimeFormat("en-MY", {
      day: "numeric",
      month: "short",
    }).format(new Date(w.start + WEEK)),
  }));
}

export function StatementView({ orgId }: { orgId: string | null }) {
  const statement = useStatement(orgId);
  return (
    <ReportState query={statement} notFound="This wallet has no statement.">
      {() => <Body statement={statement.data!} personal={!orgId} />}
    </ReportState>
  );
}

function Body({
  statement,
  personal,
}: {
  statement: WalletStatement;
  personal: boolean;
}) {
  // An organization's wallet neither adds funds nor donates: only what it received and withdrew applies.
  const kinds = personal
    ? KINDS
    : KINDS.filter(
        (k) => k.kind === "DONATION_RECEIVED" || k.kind === "WITHDRAWAL",
      );
  const [now] = useState(() => Date.now());
  const { totals, entries, wallet } = statement;
  const weeks = byWeek(entries, now);
  const net = kinds.reduce(
    (sum, k) =>
      sum + (k.sign === "+" ? 1 : -1) * Number(totals[k.kind].tokenAmount),
    0,
  );

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <p className="mr-auto text-[13px] text-muted-foreground">
          Everything that moved through this wallet, with each Sepolia
          transaction.{" "}
          <span className="font-mono">
            As of {dateTimeFormat.format(new Date(statement.asOf))}
          </span>
        </p>
        <Button
          variant="outline"
          className="rounded-sm print:hidden"
          onClick={() => window.print()}
        >
          <PrinterIcon aria-hidden="true" />
          Print
        </Button>
      </div>

      <section
        aria-label="Totals"
        className={cn(
          "grid gap-3 sm:grid-cols-2",
          personal && "lg:grid-cols-4",
        )}
      >
        {kinds.map((k) => (
          <div
            key={k.kind}
            className="rounded-sm border border-border border-t-[3px] bg-card px-4 py-4 break-inside-avoid"
            style={{ borderTopColor: k.color }}
          >
            <p className="font-mono text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
              {k.label}
            </p>
            <p className="mt-1.5">
              <span className="font-heading text-4xl leading-none font-extrabold tabular-nums">
                {fmtUsdc(totals[k.kind].tokenAmount)}
              </span>
              <span className="ml-1.5 font-mono text-xs text-muted-foreground">
                {TOKEN_SYMBOL}
              </span>
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {fmtCount(totals[k.kind].count)} in all
            </p>
          </div>
        ))}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="In and out">
          <Donut
            label="Money in and out by kind"
            slices={kinds.map((k) => ({
              key: k.kind,
              label: k.label,
              value: Number(totals[k.kind].tokenAmount),
              display: `${k.sign}${fmtUsdc(totals[k.kind].tokenAmount)}`,
              color: k.color,
            }))}
            center={
              wallet.balance
                ? fmtUsdc(wallet.balance.trnsk)
                : fmtUsdc(String(Math.max(0, net)))
            }
            centerLabel={wallet.balance ? "Balance" : "Net"}
            size={164}
          />
        </Panel>
        <Panel title="By week" sub="In above the line, out below">
          <ChartContainer
            config={weekConfig}
            className="aspect-auto h-52 w-full"
          >
            <BarChart
              data={weeks}
              stackOffset="sign"
              margin={{ top: 8, right: 4, left: 4, bottom: 0 }}
            >
              <CartesianGrid vertical={false} />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                interval="preserveStartEnd"
              />
              <ReferenceLine y={0} stroke="var(--border)" />
              <ChartTooltip
                cursor={false}
                content={
                  <ChartTooltipContent
                    formatter={(v, n) => (
                      <span className="font-mono">{`${n === "in" ? "In" : "Out"} ${fmtUsdc(String(Math.abs(Number(v))))} ${TOKEN_SYMBOL}`}</span>
                    )}
                  />
                }
              />
              <Bar
                dataKey="in"
                stackId="w"
                fill="var(--color-in)"
                radius={[3, 3, 0, 0]}
                isAnimationActive={false}
              />
              <Bar
                dataKey="out"
                stackId="w"
                fill="var(--color-out)"
                radius={[0, 0, 3, 3]}
                isAnimationActive={false}
              />
            </BarChart>
          </ChartContainer>
        </Panel>
      </div>

      <section className="grid gap-3">
        <h2 className="font-heading text-[1.75rem] leading-none font-extrabold uppercase">
          Entries
        </h2>
        {entries.length ? (
          <div className="overflow-x-auto rounded-sm border border-border bg-card">
            <table className="w-full min-w-[680px] text-[13px]">
              <thead>
                <tr>
                  <th className={tableHead}>Date</th>
                  <th className={tableHead}>What</th>
                  <th className={tableHead}>Status</th>
                  <th className={cn(tableHead, "text-right")}>Amount</th>
                  <th className={tableHead}>Transaction</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((e) => (
                  <tr key={`${e.kind}:${e.id}`}>
                    <td
                      className={cn(
                        tableCell,
                        "font-mono whitespace-nowrap text-muted-foreground",
                      )}
                    >
                      {dateFormat.format(new Date(e.at))}
                    </td>
                    <td className={tableCell}>
                      <span className="block font-medium">
                        {ENTRY_LABEL[e.kind]}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {counterpart(e)}
                      </span>
                    </td>
                    <td className={tableCell}>
                      <span className="rounded-full border border-border px-2 py-0.5 text-xs whitespace-nowrap">
                        {statusLabel(e)}
                      </span>
                    </td>
                    <td
                      className={cn(
                        tableCell,
                        "text-right font-mono whitespace-nowrap tabular-nums",
                        e.direction === "IN" && "text-chart-2",
                      )}
                    >
                      {e.tokenAmount
                        ? `${e.direction === "IN" ? "+" : "−"}${formatAmount(e.tokenAmount)}`
                        : "—"}
                    </td>
                    <td className={cn(tableCell, "font-mono text-xs")}>
                      {e.txHash ? (
                        <a
                          href={txUrl(e.txHash)}
                          target="_blank"
                          rel="noreferrer"
                          className="text-muted-foreground hover:text-foreground"
                        >
                          {shortHex(e.txHash)} ↗
                        </a>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="rounded-sm border border-dashed border-border px-5 py-10 text-center text-[13px] text-muted-foreground">
            Nothing has moved through this wallet yet.
          </p>
        )}
        <EvidenceNote>
          The 200 latest entries. MYR amounts are as reported by the payout
          provider.
        </EvidenceNote>
      </section>
    </div>
  );
}
