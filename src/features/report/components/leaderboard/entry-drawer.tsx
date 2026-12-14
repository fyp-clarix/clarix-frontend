"use client";

import { EntityAvatar } from "@/components/display/entity-avatar";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import type {
  Leaderboard,
  LeaderboardContribution,
  LeaderboardEntry,
} from "@/lib/api";
import { dateFormat } from "@/lib/format";
import { formatAmount, TOKEN_SYMBOL } from "@/lib/token-amount";
import {
  ArrowUpRightIcon,
  CoinsIcon,
  HandHelpingIcon,
  TruckIcon,
  XIcon,
} from "lucide-react";
import Link from "next/link";
import { formatPoints, isPlace } from "../../lib/leaderboard";
import { Medal } from "./medal";

const TYPE = {
  DELIVERY: { icon: TruckIcon, verb: "Delivered" },
  VOLUNTEER: { icon: HandHelpingIcon, verb: "Volunteered to deliver" },
  DONATION: { icon: CoinsIcon, verb: "Donated to" },
} as const;

function Contribution({ c }: { c: LeaderboardContribution }) {
  const { icon: Icon, verb } = TYPE[c.type];
  return (
    <li className="flex gap-3 py-3 first:pt-0 last:pb-0">
      <span
        className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/12 text-primary"
        aria-hidden="true"
      >
        <Icon className="size-4" />
      </span>
      <span className="grid min-w-0 flex-1 gap-0.5">
        <span className="text-[14px] leading-snug">
          {verb} <strong className="font-semibold">{c.itemDescription}</strong>
          {c.tokenAmount && (
            <>
              {" "}
              · {formatAmount(c.tokenAmount)} {TOKEN_SYMBOL}
            </>
          )}
        </span>
        <span className="truncate text-[12px] text-muted-foreground">
          {c.requestTitle}
          {c.eventTitle ? ` · ${c.eventTitle}` : " · appeal"}
        </span>
      </span>
      <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
        {dateFormat.format(new Date(c.at))}
      </span>
    </li>
  );
}

/** A contributor's details, sliding in from the right: score, what it is made of, categories and latest work. */
export function EntryDrawer({
  entry,
  points,
  onClose,
}: {
  entry: LeaderboardEntry | null;
  points: Leaderboard["points"] | undefined;
  onClose: () => void;
}) {
  return (
    <Dialog open={entry !== null} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="top-0 right-0 left-auto h-dvh max-h-dvh w-full max-w-full translate-x-0 translate-y-0 content-start gap-6 overflow-y-auto rounded-none p-6 sm:max-w-md data-closed:slide-out-to-right data-closed:zoom-out-100 data-open:slide-in-from-right data-open:zoom-in-100"
      >
        {entry && (
          <>
            <div className="flex items-start gap-4">
              <span className="relative">
                <EntityAvatar
                  url={entry.pictureUrl}
                  id={entry.id}
                  name={entry.name}
                  size={72}
                  kind={
                    entry.kind === "ORGANIZATION" ? "organization" : undefined
                  }
                  className="rounded-full"
                />
                {isPlace(entry.rank) && (
                  <Medal
                    place={entry.rank}
                    size={26}
                    className="absolute -right-2 -bottom-3"
                  />
                )}
              </span>
              <div className="grid min-w-0 flex-1 gap-1">
                <p className="font-mono text-[11px] tracking-[0.14em] text-muted-foreground uppercase">
                  Rank {entry.rank} ·{" "}
                  {entry.kind === "ORGANIZATION" ? "Organization" : "Member"}
                </p>
                <DialogTitle className="font-heading text-3xl leading-none font-extrabold break-words uppercase">
                  {entry.name}
                </DialogTitle>
                <DialogDescription>
                  {entry.contributions} completed{" "}
                  {entry.contributions === 1 ? "contribution" : "contributions"}
                  , latest {dateFormat.format(new Date(entry.lastAt))}
                </DialogDescription>
                {entry.kind === "ORGANIZATION" && (
                  <Link
                    href={`/organizations/${entry.id}`}
                    className="inline-flex w-fit items-center gap-1 text-[13px] font-medium text-primary hover:underline"
                  >
                    Public profile: funds and activity{" "}
                    <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
                  </Link>
                )}
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={onClose}
                className="grid size-8 shrink-0 place-items-center rounded-sm text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <XIcon className="size-4" aria-hidden="true" />
              </button>
            </div>

            <div className="rounded-md border border-border bg-card p-4">
              <p className="font-mono text-[10.5px] tracking-[0.14em] text-muted-foreground uppercase">
                Impact points
              </p>
              <p className="font-heading text-6xl leading-none font-extrabold tabular-nums">
                {formatPoints(entry.points)}
              </p>
              <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-border pt-3">
                {(
                  [
                    [
                      "Deliveries",
                      String(entry.deliveries),
                      points ? `× ${points.delivery}` : null,
                    ],
                    [
                      "Volunteered",
                      String(entry.volunteerMissions),
                      points ? `× ${points.volunteer}` : null,
                    ],
                    ["Donated", `${formatAmount(entry.donated)}`, TOKEN_SYMBOL],
                  ] as const
                ).map(([label, value, note]) => (
                  <div key={label} className="grid gap-0.5">
                    <dt className="font-mono text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
                      {label}
                    </dt>
                    <dd className="font-heading text-2xl leading-none font-extrabold tabular-nums">
                      {value}
                    </dd>
                    {note && (
                      <dd className="font-mono text-[10.5px] text-muted-foreground">
                        {note}
                      </dd>
                    )}
                  </div>
                ))}
              </dl>
            </div>

            {entry.categories.length > 0 && (
              <section
                aria-labelledby="drawer-categories"
                className="grid gap-2"
              >
                <h3
                  id="drawer-categories"
                  className="font-mono text-[11px] tracking-[0.14em] text-muted-foreground uppercase"
                >
                  Helped with
                </h3>
                <ul className="flex flex-wrap gap-1.5">
                  {entry.categories.map((c) => (
                    <li
                      key={c.code}
                      className="rounded-full border border-border px-2.5 py-1 text-[12px]"
                    >
                      {c.name}{" "}
                      <span className="font-mono text-muted-foreground tabular-nums">
                        {c.count}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section aria-labelledby="drawer-recent" className="grid gap-2">
              <h3
                id="drawer-recent"
                className="font-mono text-[11px] tracking-[0.14em] text-muted-foreground uppercase"
              >
                Latest contributions
              </h3>
              <ul className="divide-y divide-border">
                {entry.recent.map((c, i) => (
                  <Contribution key={i} c={c} />
                ))}
              </ul>
            </section>

            {points && (
              <p className="text-[12px] text-muted-foreground">
                Points: {points.delivery} per completed delivery,{" "}
                {points.volunteer} per completed volunteer mission,{" "}
                {points.perUsdc} per {TOKEN_SYMBOL} donated. Only completed work
                and confirmed donations count.
              </p>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
