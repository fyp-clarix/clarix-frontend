"use client";

import { SortSelect } from "@/components/forms/sort-select";
import { EntityAvatar } from "@/components/display/entity-avatar";
import { Pager } from "@/components/table/pager";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { useHydrated } from "@/hooks/use-hydrated";
import type {
  DirectoryParams,
  OrganizationList as Directory,
  OrganizationType,
} from "@/lib/api";
import { dateFormat } from "@/lib/format";
import { cn } from "@/lib/utils";
import { SearchIcon, SearchXIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { TYPE_LABEL } from "../../constants";
import { useOrganizations } from "../../queries/organization";

const PAGE_SIZE = 13; // one large tile and twelve small ones fill the mosaic
const SORTS: { value: NonNullable<DirectoryParams["sort"]>; label: string }[] =
  [
    { value: "ACTIVE", label: "Most active" },
    { value: "NAME", label: "Name" },
    { value: "NEWEST", label: "Newest" },
  ];
const chip =
  "inline-flex h-8 items-center rounded-full border px-3.5 text-[13px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
const mono = "font-mono text-[11px] tracking-[0.12em] uppercase";

type Org = Directory["items"][number];

function LiveDot({ label }: { label?: string }) {
  return (
    <span
      className="relative flex size-2.5"
      aria-label={label}
      role={label ? "img" : undefined}
    >
      <span className="absolute inline-flex size-full rounded-full bg-chart-2 opacity-60 motion-safe:animate-ping" />
      <span className="relative inline-flex size-2.5 rounded-full bg-chart-2" />
    </span>
  );
}

/** The organization leading the most right now: the big tile, with its three numbers. */
function FeatureTile({ org }: { org: Org }) {
  return (
    <Link
      href={`/organizations/${org.id}`}
      className="group relative col-span-2 row-span-2 grid content-between gap-5 rounded-md border border-border bg-card p-6 no-underline transition-[border-color,transform,box-shadow] hover:-translate-y-0.5 hover:border-foreground/40 hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none motion-reduce:hover:translate-y-0"
    >
      {org.activeEvents > 0 && (
        <span className="absolute top-5 right-5 flex items-center gap-2 text-xs text-chart-2">
          <LiveDot />
          {org.activeEvents === 1
            ? "In an active event"
            : `In ${org.activeEvents} active events`}
        </span>
      )}
      <EntityAvatar
        url={org.logoUrl}
        id={org.id}
        name={org.name}
        size={96}
        kind="organization"
        className="rounded-lg"
      />
      <span className="grid gap-1.5">
        <span className="font-heading text-4xl leading-[0.95] font-extrabold text-foreground uppercase">
          {org.name}
        </span>
        <span className="text-sm text-muted-foreground">
          {TYPE_LABEL[org.type]}
          {org.verifiedAt &&
            ` · verified ${dateFormat.format(new Date(org.verifiedAt))}`}
        </span>
      </span>
      <span className="grid grid-cols-3 gap-3 border-t border-border pt-4">
        {(
          [
            [org.eventsLed, "events led"],
            [org.eventsJoined, "joined"],
            [org.missionsCompleted, "missions done"],
          ] as const
        ).map(([value, text]) => (
          <span key={text} className="grid">
            <span className="font-heading text-3xl leading-none font-extrabold tabular-nums">
              {value}
            </span>
            <span className={cn(mono, "text-muted-foreground")}>{text}</span>
          </span>
        ))}
      </span>
    </Link>
  );
}

function Tile({ org }: { org: Org }) {
  const facts = [
    org.eventsLed && `${org.eventsLed} led`,
    org.eventsJoined && `${org.eventsJoined} joined`,
    org.missionsCompleted && `${org.missionsCompleted} missions`,
  ].filter(Boolean);
  return (
    <Link
      href={`/organizations/${org.id}`}
      className="group relative grid content-between gap-3 rounded-md border border-border bg-card p-4 no-underline transition-[border-color,transform,box-shadow] hover:-translate-y-0.5 hover:border-foreground/40 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none motion-reduce:hover:translate-y-0"
    >
      <span className="flex items-start justify-between">
        <EntityAvatar
          url={org.logoUrl}
          id={org.id}
          name={org.name}
          size={52}
          kind="organization"
          className="rounded-md"
        />
        {org.activeEvents > 0 && <LiveDot label="In an active event" />}
      </span>
      <span className="grid gap-0.5">
        <span className="line-clamp-2 text-[15px] leading-snug font-semibold text-foreground">
          {org.name}
        </span>
        <span className="truncate text-xs text-muted-foreground">
          {TYPE_LABEL[org.type]}
          {facts.length > 0 && ` · ${facts.join(" · ")}`}
        </span>
      </span>
    </Link>
  );
}

/** /organizations: the verified organizations, the most active in the big tile, with type filters, search and sort. */
export function OrganizationList() {
  const [type, setType] = useState<OrganizationType | undefined>();
  const [sort, setSort] =
    useState<NonNullable<DirectoryParams["sort"]>>("ACTIVE");
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, isPlaceholderData, refetch } =
    useOrganizations({ page, pageSize: PAGE_SIZE, type, sort, q });
  const wall =
    useOrganizations({ page: 1, pageSize: 40, sort: "NAME" }).data?.items ?? [];
  const { account, isLoading: sessionLoading } = useAuth();
  const hydrated = useHydrated();
  // Signed-out visitors see it too: the protected page sends them to sign in first.
  const canRegister =
    hydrated &&
    !sessionLoading &&
    !account?.membership &&
    account?.platformRole !== "SYSTEM_ADMIN";

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQ(text.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [text]);

  const items = data?.items ?? [];
  // The big tile only leads the first page of the default view, when someone is active.
  const feature =
    page === 1 && sort === "ACTIVE" && !q && items[0]?.activeEvents
      ? items[0]
      : null;
  const rest = feature ? items.slice(1) : items;

  return (
    <main className="mx-auto grid w-full max-w-6xl flex-1 content-start gap-7 px-5 pt-26 pb-16">
      <div className="relative flex flex-wrap items-end justify-between gap-6 overflow-hidden rounded-lg bg-[#1a2026] px-7 py-9 text-[#fbfaf6] sm:px-10">
        {/* A slow roll-call of every logo behind the title. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 grid content-center gap-3 opacity-[0.14]"
        >
          {[0, 1].map((row) => (
            <div
              key={row}
              className={cn(
                "flex w-max gap-3 motion-safe:animate-[logo-drift_60s_linear_infinite]",
                row === 1 && "-ml-10 [animation-direction:reverse]",
              )}
            >
              {[...wall, ...wall].map((org, i) => (
                <EntityAvatar
                  key={`${org.id}-${i}`}
                  url={org.logoUrl}
                  id={org.id}
                  name=""
                  size={64}
                  kind="organization"
                  className="rounded-md"
                />
              ))}
            </div>
          ))}
        </div>
        <div className="relative grid gap-2.5">
          <span className={cn(mono, "text-[#e6c88d]")}>Verified on Clarix</span>
          <h1 className="font-stencil text-[clamp(3rem,9vw,5.5rem)] leading-[0.88] font-extrabold tracking-[0.02em] uppercase">
            Organizations
          </h1>
          <p className="text-base text-[#c9cfd4]">
            The NGOs and agencies behind every event.
          </p>
        </div>
        <div className="relative flex gap-7">
          {(
            [
              [data?.totals.verified, "verified"],
              [data?.totals.activeNow, "active now"],
              [data?.totals.missionsCompleted, "missions done"],
            ] as const
          ).map(([value, text]) => (
            <span key={text} className="grid">
              <span className="font-heading text-5xl leading-none font-extrabold tabular-nums">
                {value ?? "–"}
              </span>
              <span className={cn(mono, "text-[#c9cfd4]")}>{text}</span>
            </span>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <div
          className="flex flex-wrap gap-2"
          role="group"
          aria-label="Filter by type"
        >
          {([undefined, "NGO", "GOVERNMENT_AGENCY"] as const).map((value) => (
            <button
              key={value ?? "all"}
              type="button"
              aria-pressed={type === value}
              onClick={() => {
                setType(value);
                setPage(1);
              }}
              className={cn(
                chip,
                type === value
                  ? "border-foreground bg-foreground text-background"
                  : "border-border bg-card text-foreground hover:border-foreground/40",
              )}
            >
              {value ? TYPE_LABEL[value] : "All"}
            </button>
          ))}
        </div>
        <label className="flex min-w-44 flex-1 items-center gap-2 rounded-sm border border-input bg-card px-2.5 py-1.5 text-muted-foreground focus-within:outline-2 focus-within:outline-ring sm:ml-auto sm:max-w-64">
          <SearchIcon className="size-4 shrink-0" aria-hidden="true" />
          <input
            type="search"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Search organizations"
            aria-label="Search organizations"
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
          label="Sort organizations"
        />
        {canRegister && (
          <Link
            href="/organizations/apply"
            className={cn(
              buttonVariants({ variant: "outline" }),
              "h-9 rounded-sm px-3.5",
            )}
          >
            Register an organization
          </Link>
        )}
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4" aria-busy="true">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton
              key={i}
              className={cn(
                "h-40 rounded-md",
                i === 0 && "col-span-2 row-span-2 h-auto",
              )}
            />
          ))}
        </div>
      ) : isError ? (
        <p className="rounded-sm border border-border bg-card px-4 py-5 text-sm text-muted-foreground">
          Couldn&apos;t load organizations.{" "}
          <button
            type="button"
            className="text-foreground underline underline-offset-4"
            onClick={() => refetch()}
          >
            Retry
          </button>
        </p>
      ) : items.length === 0 ? (
        <div className="grid justify-items-center gap-2 rounded-sm border border-dashed border-border px-5 py-10 text-center text-sm text-muted-foreground">
          <SearchXIcon className="size-6" aria-hidden="true" />
          <p className="font-medium text-foreground">
            {q || type
              ? "No organizations match"
              : "No verified organizations yet"}
          </p>
        </div>
      ) : (
        <ul
          className={cn(
            "grid auto-rows-[10.5rem] grid-cols-2 gap-4 transition-opacity sm:grid-cols-3 lg:grid-cols-4",
            isPlaceholderData && "opacity-60",
          )}
        >
          {feature && (
            <li className="contents">
              <FeatureTile org={feature} />
            </li>
          )}
          {rest.map((org, i) => (
            <li
              key={org.id}
              className="grid motion-safe:animate-[tile-in_420ms_ease-out_both]"
              style={{ animationDelay: `${Math.min(i, 12) * 30}ms` }}
            >
              <Tile org={org} />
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
    </main>
  );
}
