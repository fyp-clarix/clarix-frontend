"use client";

import { Button } from "@/components/ui/button";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api";
import { dateTimeFormat } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ArrowLeftIcon, InfoIcon, PrinterIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Cell, Pie, PieChart } from "recharts";

// Shared parts of the S8 report pages: one look across R1–R4, T1 and T2, and one print layout.

export const REPORT_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "var(--event-4)",
  "var(--event-5)",
];

export const sectionTitle =
  "font-heading text-[1.75rem] leading-none font-extrabold text-foreground uppercase";
export const eyebrow =
  "font-mono text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase";

export function ReportMasthead({
  back,
  eyebrow: label,
  title,
  meta,
  asOf,
  leading,
}: {
  back?: { href: string; label: string };
  eyebrow: string;
  title: string;
  meta?: ReactNode;
  asOf: string;
  leading?: ReactNode;
}) {
  return (
    <header className="grid gap-4 border-b border-border pb-6">
      {back && (
        <Link
          href={back.href}
          className="inline-flex w-fit items-center gap-1.5 text-[13px] text-muted-foreground hover:text-foreground print:hidden"
        >
          <ArrowLeftIcon className="size-3.5" aria-hidden="true" />
          {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-end gap-5">
        <div className="flex min-w-0 flex-1 basis-96 items-end gap-5">
          {leading}
          <div className="min-w-0">
            <p className={eyebrow}>{label}</p>
            <h1 className="mt-2 font-heading text-5xl leading-[0.92] font-extrabold text-foreground uppercase sm:text-6xl">
              {title}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px]">
              {meta}
              <span className="font-mono text-muted-foreground">
                As of {dateTimeFormat.format(new Date(asOf))}
              </span>
            </div>
          </div>
        </div>
        <Button
          variant="outline"
          className="rounded-sm print:hidden"
          onClick={() => window.print()}
        >
          <PrinterIcon aria-hidden="true" />
          Print
        </Button>
      </div>
    </header>
  );
}

export function Kpi({
  label,
  value,
  unit,
  hint,
  tone,
  children,
}: {
  label: string;
  value: ReactNode;
  unit?: string;
  hint?: ReactNode;
  tone?: "primary" | "destructive";
  children?: ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex items-center gap-4 rounded-sm border bg-card px-4 py-4 break-inside-avoid",
        tone === "destructive" ? "border-destructive/60" : "border-border",
      )}
    >
      {children}
      <div className="min-w-0">
        <p
          className={cn(eyebrow, tone === "destructive" && "text-destructive")}
        >
          {label}
        </p>
        <p className="mt-1.5">
          <span
            className={cn(
              "font-heading text-[2.5rem] leading-none font-extrabold tabular-nums",
              tone === "primary" && "text-primary",
              tone === "destructive" && "text-destructive",
            )}
          >
            {value}
          </span>
          {unit && (
            <span className="ml-1.5 font-mono text-xs text-muted-foreground">
              {unit}
            </span>
          )}
        </p>
        {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
      </div>
    </div>
  );
}

export const KpiRow = ({
  children,
  min = "13rem",
}: {
  children: ReactNode;
  min?: string;
}) => (
  <section
    aria-label="Key figures"
    className="grid gap-3.5"
    style={{
      gridTemplateColumns: `repeat(auto-fit, minmax(min(${min}, 100%), 1fr))`,
    }}
  >
    {children}
  </section>
);

export function Panel({
  title,
  sub,
  children,
  className,
  action,
}: {
  title: string;
  sub?: string;
  children: ReactNode;
  className?: string;
  action?: ReactNode;
}) {
  return (
    <section
      className={cn(
        "grid content-start gap-4 rounded-sm border border-border bg-card px-5 py-5 break-inside-avoid sm:px-6",
        className,
      )}
    >
      <div className="flex flex-wrap items-end gap-3">
        <div className="mr-auto">
          <h2 className={sectionTitle}>{title}</h2>
          {sub && (
            <p className="mt-1.5 text-[13px] text-muted-foreground">{sub}</p>
          )}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/** A small ring for a single share (0–100), e.g. funds covered. */
export function Ring({
  value,
  size = 60,
  color = "var(--chart-1)",
}: {
  value: number;
  size?: number;
  color?: string;
}) {
  return (
    <span
      className="grid shrink-0 place-items-center rounded-full"
      style={{
        width: size,
        height: size,
        background: `conic-gradient(${color} 0 ${value}%, var(--secondary) ${value}% 100%)`,
      }}
      aria-hidden="true"
    >
      <span
        className="rounded-full bg-card"
        style={{ width: size * 0.68, height: size * 0.68 }}
      />
    </span>
  );
}

export type Slice = {
  key: string;
  label: ReactNode;
  value: number;
  display: string;
  color?: string;
  href?: string;
};

/** A donut with its legend. Slices with no value are left out of the ring but kept in the legend. */
export function Donut({
  slices,
  center,
  centerLabel,
  label,
  size = 180,
}: {
  slices: Slice[];
  center: ReactNode;
  centerLabel?: string;
  label: string;
  size?: number;
}) {
  const coloured = slices.map((s, i) => ({
    ...s,
    color: s.color ?? REPORT_COLORS[i % REPORT_COLORS.length],
  }));
  const config = Object.fromEntries(
    coloured.map((s) => [
      s.key,
      { label: typeof s.label === "string" ? s.label : s.key, color: s.color },
    ]),
  ) satisfies ChartConfig;
  const data = coloured
    .filter((s) => s.value > 0)
    .map((s) => ({ key: s.key, value: s.value, fill: s.color }));
  return (
    <div className="flex flex-wrap items-center gap-x-7 gap-y-4">
      <div
        className="relative shrink-0"
        style={{ width: size, height: size }}
        role="img"
        aria-label={label}
      >
        {data.length ? (
          <ChartContainer
            config={config}
            className="aspect-square h-full w-full"
            initialDimension={{ width: size, height: size }}
          >
            <PieChart>
              <ChartTooltip
                cursor={false}
                content={<ChartTooltipContent hideLabel nameKey="key" />}
              />
              <Pie
                data={data}
                dataKey="value"
                nameKey="key"
                innerRadius="66%"
                outerRadius="100%"
                strokeWidth={2}
                stroke="var(--card)"
                isAnimationActive={false}
              >
                {data.map((d) => (
                  <Cell key={d.key} fill={d.fill} />
                ))}
              </Pie>
            </PieChart>
          </ChartContainer>
        ) : (
          <span className="block size-full rounded-full border-[14px] border-secondary" />
        )}
        <span className="pointer-events-none absolute inset-0 grid place-content-center text-center">
          <span className="font-heading text-[1.7rem] leading-none font-extrabold tabular-nums">
            {center}
          </span>
          {centerLabel && (
            <span className="mt-1 font-mono text-[10.5px] tracking-widest text-muted-foreground uppercase">
              {centerLabel}
            </span>
          )}
        </span>
      </div>
      <ul className="grid min-w-48 flex-1 gap-2 text-[13px]">
        {coloured.map((s) => (
          <li key={s.key} className="flex min-w-0 items-center gap-2.5">
            <span
              className="size-2.5 shrink-0 rounded-[3px]"
              style={{ background: s.color }}
              aria-hidden="true"
            />
            <span className="min-w-0 flex-1 truncate">
              {s.href ? (
                <Link href={s.href} className="hover:underline">
                  {s.label}
                </Link>
              ) : (
                s.label
              )}
            </span>
            <span className="shrink-0 font-mono whitespace-nowrap tabular-nums">
              {s.display}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Segments of one bar (counts per status), with each count and label below. */
export function StatusStrip({
  segments,
  label,
}: {
  segments: { key: string; label: string; value: number; color: string }[];
  label: string;
}) {
  const total = segments.reduce((sum, s) => sum + s.value, 0);
  return (
    <div className="grid gap-3">
      <div
        className="flex h-7 gap-0.5 overflow-hidden rounded-sm bg-secondary"
        role="img"
        aria-label={`${label}: ${segments.map((s) => `${s.value} ${s.label}`).join(", ")}`}
      >
        {total > 0 &&
          segments
            .filter((s) => s.value > 0)
            .map((s) => (
              <span
                key={s.key}
                style={{
                  width: `${(s.value / total) * 100}%`,
                  background: s.color,
                }}
              />
            ))}
      </div>
      <div
        className="grid gap-2 text-xs"
        style={{
          gridTemplateColumns: `repeat(${segments.length}, minmax(0, 1fr))`,
        }}
      >
        {segments.map((s) => (
          <span key={s.key} className="grid gap-0.5">
            <span className="flex items-center gap-1.5 font-heading text-2xl leading-none font-extrabold tabular-nums">
              <span
                className="size-2 rounded-full"
                style={{ background: s.color }}
                aria-hidden="true"
              />
              {s.value}
            </span>
            <span className="text-muted-foreground">{s.label}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

/** One horizontal bar per kind: solid part(s) of a whole, with the figures on the right. */
export function BarRows({
  rows,
  legend,
}: {
  rows: {
    key: string;
    label: string;
    parts: { value: number; color: string }[];
    text: string;
    outline?: boolean;
  }[];
  legend?: { label: string; color: string; outline?: boolean }[];
}) {
  if (!rows.length)
    return <p className="text-[13px] text-muted-foreground">Nothing yet.</p>;
  return (
    // Sized by its own box, not the window: a narrow card stacks label, bar and figures.
    <div className="@container grid gap-3.5">
      {legend && (
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          {legend.map((l) => (
            <span key={l.label} className="inline-flex items-center gap-1.5">
              <span
                className={cn(
                  "size-2.5 rounded-[3px]",
                  l.outline && "border border-dashed",
                )}
                style={
                  l.outline ? { borderColor: l.color } : { background: l.color }
                }
                aria-hidden="true"
              />
              {l.label}
            </span>
          ))}
        </div>
      )}
      {rows.map((r) => (
        <div
          key={r.key}
          className="grid gap-1.5 @xl:grid-cols-[minmax(0,11rem)_minmax(0,1fr)_minmax(0,12rem)] @xl:items-center @xl:gap-4"
        >
          <span className="truncate text-[13px]">{r.label}</span>
          <span
            className={cn(
              "flex h-3.5 overflow-hidden rounded-[4px]",
              r.outline
                ? "bg-primary/10 outline-1 -outline-offset-1 outline-primary/50 outline-dashed"
                : "bg-secondary",
            )}
          >
            {r.parts.map((p, i) => (
              <span
                key={i}
                style={{ width: `${p.value}%`, background: p.color }}
              />
            ))}
          </span>
          <span className="font-mono text-xs text-muted-foreground tabular-nums @xl:text-right">
            {r.text}
          </span>
        </div>
      ))}
    </div>
  );
}

export function EvidenceNote({ children }: { children: ReactNode }) {
  return (
    <p className="flex max-w-[85ch] items-start gap-2 text-xs text-muted-foreground">
      <InfoIcon className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

export const tableHead =
  "px-3.5 py-2.5 text-left font-mono text-[10.5px] font-medium tracking-[0.1em] text-muted-foreground uppercase";
export const tableCell = "border-t border-border px-3.5 py-3 align-middle";

/** Loading, refused and failed states for a whole report. */
export function ReportState({
  query,
  notFound,
  children,
}: {
  query: {
    isPending: boolean;
    isError: boolean;
    error: unknown;
    refetch: () => unknown;
  };
  notFound: string;
  children: () => ReactNode;
}) {
  if (query.isPending)
    return (
      <div className="grid gap-4" aria-busy="true">
        <Skeleton className="h-28 w-full" />
        <div className="grid gap-3 sm:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
        <Skeleton className="h-72 w-full" />
      </div>
    );
  if (query.isError) {
    const status = query.error instanceof ApiError ? query.error.status : 0;
    return (
      <div className="grid justify-items-center gap-3 rounded-sm border border-dashed border-border px-5 py-14 text-center">
        <p className="font-semibold">
          {status === 404
            ? notFound
            : status === 403
              ? "You don't have access to this report."
              : "Couldn't load this report."}
        </p>
        {status !== 404 && status !== 403 && (
          <Button
            variant="outline"
            size="sm"
            className="rounded-sm"
            onClick={() => query.refetch()}
          >
            Try again
          </Button>
        )}
      </div>
    );
  }
  return <>{children()}</>;
}
