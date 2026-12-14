"use client";

import { SortSelect } from "@/components/forms/sort-select";
import { EntityAvatar } from "@/components/display/entity-avatar";
import { Pager } from "@/components/table/pager";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/features/auth/hooks/use-auth";
import type { AidRequestStatus, AppealSort } from "@/lib/api";
import { formatAmount, TOKEN_SYMBOL } from "@/lib/token-amount";
import { cn } from "@/lib/utils";
import { PlusIcon, SearchIcon, SearchXIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { canRequestAsMember } from "../../lib/permissions";
import { usePublicAppeals } from "../../queries";
import { AppealCard } from "./appeal-card";
import { appealShare } from "./appeal-numbers";

const PAGE_SIZE = 12;
const SORTS: { value: AppealSort; label: string }[] = [
  { value: "MOST_NEEDED", label: "Most needed" },
  { value: "NEARLY_FUNDED", label: "Nearly funded" },
  { value: "NEWEST", label: "Newest" },
];
const TABS: { value: AidRequestStatus; label: string }[] = [
  { value: "OPEN", label: "Open" },
  { value: "TARGET_MET", label: "Funded" },
];
const stat = "grid content-start gap-0.5";
const statValue =
  "font-heading text-5xl leading-none font-extrabold text-foreground tabular-nums";
const statLabel =
  "font-mono text-[11px] tracking-[0.12em] text-muted-foreground uppercase";

/** /appeals: funds-only appeals outside any event, with the nearest to its target in the spotlight. */
export function AppealsView() {
  const { account } = useAuth();
  const [status, setStatus] = useState<AidRequestStatus>("OPEN");
  const [sort, setSort] = useState<AppealSort>("MOST_NEEDED");
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [now] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQ(text.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [text]);

  const appeals = usePublicAppeals({
    status,
    sort,
    q,
    page,
    pageSize: PAGE_SIZE,
  });
  const spotlight = usePublicAppeals({
    status: "OPEN",
    sort: "NEARLY_FUNDED",
    pageSize: 1,
  }).data?.items[0];
  const data = appeals.data;

  return (
    <main className="mx-auto grid w-full max-w-6xl flex-1 content-start gap-8 px-5 pt-26 pb-16">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div className="grid max-w-2xl gap-2.5">
          <span className={statLabel}>Outside any event</span>
          <h1 className="font-heading text-7xl leading-[0.88] font-extrabold text-foreground uppercase">
            Appeals
          </h1>
          <p className="text-base text-muted-foreground">
            Direct fundraising from verified organizations and members. Every
            donation goes straight to their wallet and is recorded on
            blockchain.
          </p>
        </div>
        {account ? (
          canRequestAsMember(account) && (
            <Link
              href="/appeals/new"
              className={cn(buttonVariants(), "h-11 rounded-sm px-5")}
            >
              <PlusIcon aria-hidden="true" />
              Start an appeal
            </Link>
          )
        ) : (
          <Link
            href="/login?next=%2Fappeals%2Fnew"
            className={cn(
              buttonVariants({ variant: "outline" }),
              "h-11 rounded-sm px-5",
            )}
          >
            Sign in to start an appeal
          </Link>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        {spotlight ? (
          <Link
            href={`/appeals/${spotlight.id}`}
            className="group grid content-end gap-3.5 rounded-md bg-[#1a2026] p-7 text-[#fbfaf6] no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <span className="font-mono text-[11px] tracking-[0.12em] text-[#e6c88d] uppercase">
              {appealShare(spotlight) > 0
                ? `Nearly funded · ${appealShare(spotlight)}%`
                : "Needs help now"}
            </span>
            <span className="font-heading text-4xl leading-none font-extrabold uppercase group-hover:underline group-hover:decoration-2 group-hover:underline-offset-4">
              {spotlight.title}
            </span>
            <span className="flex items-center gap-2 text-sm text-[#c9cfd4]">
              {spotlight.requester.organization && (
                <EntityAvatar
                  url={spotlight.requester.organization.logoUrl}
                  id={spotlight.requester.organization.id}
                  name={spotlight.requester.organization.name}
                  size={20}
                  kind="organization"
                />
              )}
              {spotlight.requester.organization?.name ?? "A member"} ·{" "}
              {spotlight.location.area ?? spotlight.location.name}
            </span>
            <span
              className="h-2.5 overflow-hidden rounded-full bg-white/15"
              aria-hidden="true"
            >
              <span
                className="block h-full rounded-full bg-[#e6c88d] motion-safe:animate-[grow_900ms_ease-out]"
                style={{ width: `${appealShare(spotlight)}%` }}
              />
            </span>
            <span className="font-mono text-sm tabular-nums">
              {formatAmount(spotlight.funding.raised)} /{" "}
              {formatAmount(spotlight.funding.target)} {TOKEN_SYMBOL}
            </span>
          </Link>
        ) : (
          <Skeleton className="h-52 rounded-md" />
        )}
        <div className="grid grid-cols-2 content-center gap-5 rounded-md border border-border bg-card p-6">
          <div className={stat}>
            <span className={statValue}>{data?.statusCounts.OPEN ?? "–"}</span>
            <span className={statLabel}>open appeals</span>
          </div>
          <div className={stat}>
            <span className={statValue}>
              {data?.statusCounts.TARGET_MET ?? "–"}
            </span>
            <span className={statLabel}>fully funded</span>
          </div>
          <div className={cn(stat, "col-span-2")}>
            <span className={statValue}>
              {data ? formatAmount(data.raised) : "–"}
            </span>
            <span className={statLabel}>{TOKEN_SYMBOL} raised for appeals</span>
          </div>
        </div>
      </div>

      <section aria-label="All appeals" className="grid gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div
            role="tablist"
            aria-label="Appeal status"
            className="flex gap-0.5 border-b border-border"
          >
            {TABS.map((tab) => (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={status === tab.value}
                onClick={() => {
                  setStatus(tab.value);
                  setPage(1);
                }}
                className={cn(
                  "-mb-px inline-flex items-baseline gap-1.5 border-b-2 px-3 py-2 text-sm whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
                  status === tab.value
                    ? "border-foreground font-semibold text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {tab.label}
                <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                  {data?.statusCounts[tab.value] ?? "–"}
                </span>
              </button>
            ))}
          </div>
          <label className="flex min-w-48 flex-1 items-center gap-2 rounded-sm border border-input bg-card px-2.5 py-1.5 text-muted-foreground focus-within:outline-2 focus-within:outline-ring sm:ml-auto sm:max-w-72">
            <SearchIcon className="size-4 shrink-0" aria-hidden="true" />
            <input
              type="search"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Search appeals or organizations"
              aria-label="Search appeals"
              className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
            />
          </label>
          <SortSelect
            options={SORTS}
            value={sort}
            onChange={(value) => {
              setSort(value);
              setPage(1);
            }}
            label="Sort appeals"
          />
        </div>

        {appeals.isLoading ? (
          <div
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
            aria-busy="true"
          >
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-40 rounded-sm" />
            ))}
          </div>
        ) : appeals.isError ? (
          <p className="rounded-sm border border-border bg-card px-4 py-5 text-sm text-muted-foreground">
            Couldn&apos;t load appeals.{" "}
            <button
              type="button"
              className="text-foreground underline underline-offset-4"
              onClick={() => appeals.refetch()}
            >
              Retry
            </button>
          </p>
        ) : !data?.items.length ? (
          <div className="grid justify-items-center gap-2 rounded-sm border border-dashed border-border px-5 py-10 text-center text-sm text-muted-foreground">
            <SearchXIcon className="size-6" aria-hidden="true" />
            <p className="font-medium text-foreground">
              {q
                ? "No appeals match"
                : status === "OPEN"
                  ? "No open appeals right now"
                  : "No funded appeals yet"}
            </p>
          </div>
        ) : (
          <ul
            className={cn(
              "grid grid-cols-1 gap-4 transition-opacity sm:grid-cols-2 lg:grid-cols-3",
              appeals.isPlaceholderData && "opacity-60",
            )}
          >
            {data.items.map((appeal) => (
              <li key={appeal.id} className="grid min-w-0 grid-cols-1">
                <AppealCard appeal={appeal} now={now} />
              </li>
            ))}
          </ul>
        )}
        {data && (
          <Pager
            page={page}
            pageSize={PAGE_SIZE}
            total={data.total}
            onPage={setPage}
          />
        )}
      </section>
    </main>
  );
}
