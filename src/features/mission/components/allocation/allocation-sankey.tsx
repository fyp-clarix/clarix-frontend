"use client";

import { requestRef } from "@/lib/format";
import { EntityAvatar } from "@/components/display/entity-avatar";
import { cn } from "@/lib/utils";
import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
} from "react";
import {
  amount,
  coveredElsewhere,
  overCommitted,
  percent,
  shortfall,
  shown,
  toNumber,
  ZERO,
  type Board,
  type BoardStatus,
} from "../../lib/allocation-board";

// The event's stock as one bar on the left, banded by organization; requests on the right. Every ribbon is one
// organization's allocation to one request; its width is the quantity. Drafts are striped, approved ones solid.

const NODE_W = 10;
// The stock bar: one band per organization, end to end.
const STOCK_W = 22;
const GAP = 10;
const MIN_H = 34;
const HEAD = 44;

type Segment = {
  key: string;
  orgId: string;
  itemId: string;
  kind: "draft" | "approved";
  value: bigint;
  w: number;
  yL: number;
  yR: number;
};
type Focus = { orgId?: string; itemId?: string } | null;
type Tip = { x: number; y: number; segment: Segment } | null;

function band(x0: number, y0: number, x1: number, y1: number, w: number) {
  const xm = (x0 + x1) / 2;
  return `M${x0},${y0}C${xm},${y0} ${xm},${y1} ${x1},${y1}L${x1},${y1 + w}C${xm},${y1 + w} ${xm},${y0 + w} ${x0},${y0 + w}Z`;
}

/** Lay the board out for a width. Pure, so it only reruns when the board, filter or width change. */
function layout(board: Board, status: BoardStatus, width: number) {
  const compact = width < 640;
  const labelL = compact ? 112 : 176;
  const labelR = compact ? 132 : 208;
  const leftX = labelL;
  const rightX = width - labelR - NODE_W;

  const show = (kind: "draft" | "approved") =>
    status === "all" ||
    (status === "draft" ? kind === "draft" : kind === "approved");
  const leftValue = board.orgs.map((o) =>
    toNumber(
      o.contributed > o.approved + o.draft
        ? o.contributed
        : o.approved + o.draft,
    ),
  );
  const rightValue = board.items.map((i) => {
    const filled = i.covered + i.draft;
    return toNumber(filled > i.target ? filled : i.target);
  });
  const sumL = leftValue.reduce((a, b) => a + b, 0);
  const sumR = rightValue.reduce((a, b) => a + b, 0);
  const rows = Math.max(board.orgs.length, board.items.length, 1);
  const k = Math.min(640, Math.max(260, rows * 46)) / Math.max(sumL, sumR, 1);

  const stack = (values: number[], gap: number) => {
    let y = HEAD;
    return values.map((v) => {
      const h = Math.max(MIN_H, v * k);
      const node = { y, h };
      y += h + gap;
      return node;
    });
  };
  // The stock bands touch: together they are the whole stock.
  const left = stack(leftValue, 0);
  const right = stack(rightValue, GAP);
  const columnH = (nodes: { y: number; h: number }[]) =>
    nodes.length ? nodes[nodes.length - 1].y + nodes[nodes.length - 1].h : HEAD;
  const bodyH = Math.max(columnH(left), columnH(right)) - HEAD;

  const itemIndex = new Map(board.items.map((i, n) => [i.item.id, n]));
  const segments: Segment[] = [];
  board.orgs.forEach((o, n) => {
    let offset = 0;
    const flows = board.flows
      .filter((f) => f.orgId === o.org.id && itemIndex.has(f.itemId))
      .sort((a, b) => itemIndex.get(a.itemId)! - itemIndex.get(b.itemId)!);
    for (const f of flows)
      for (const kind of ["approved", "draft"] as const) {
        const value = f[kind];
        if (!show(kind) || value === ZERO) continue;
        const w = toNumber(value) * k;
        segments.push({
          key: `${f.orgId}|${f.itemId}|${kind}`,
          orgId: f.orgId,
          itemId: f.itemId,
          kind,
          value,
          w,
          yL: left[n].y + offset,
          yR: 0,
        });
        offset += w;
      }
  });
  // Into each request: what others already cover, then each organization in order, approved before drafts.
  const orgIndex = new Map(board.orgs.map((o, n) => [o.org.id, n]));
  board.items.forEach((i, n) => {
    let y = right[n].y + toNumber(coveredElsewhere(i, status)) * k;
    segments
      .filter((s) => s.itemId === i.item.id)
      .sort(
        (a, b) =>
          orgIndex.get(a.orgId)! - orgIndex.get(b.orgId)! ||
          (a.kind === "approved" ? -1 : 1),
      )
      .forEach((s) => {
        s.yR = y;
        y += s.w;
      });
  });

  return {
    compact,
    labelL,
    labelR,
    leftX,
    rightX,
    k,
    left,
    right,
    segments,
    height: HEAD + bodyH + 8,
  };
}

/** The Sankey view of one category and unit. Hovering an organization, a ribbon or a request lights its paths. */
export function AllocationSankey({
  board,
  status,
}: {
  board: Board;
  status: BoardStatus;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [focus, setFocus] = useState<Focus>(null);
  const [tip, setTip] = useState<Tip>(null);

  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const observer = new ResizeObserver(([entry]) =>
      setWidth(Math.round(entry.contentRect.width)),
    );
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  const view = useMemo(
    () => (width ? layout(board, status, width) : null),
    [board, status, width],
  );
  const unit = board.lane.unit;
  const orgById = useMemo(
    () => new Map(board.orgs.map((o) => [o.org.id, o])),
    [board.orgs],
  );
  const itemById = useMemo(
    () => new Map(board.items.map((i) => [i.item.id, i])),
    [board.items],
  );
  const linked = useMemo(() => {
    if (!focus) return null;
    const orgs = new Set<string>();
    const items = new Set<string>();
    for (const f of board.flows) {
      if (
        (focus.orgId && f.orgId !== focus.orgId) ||
        (focus.itemId && f.itemId !== focus.itemId) ||
        shown(f, status) === ZERO
      )
        continue;
      orgs.add(f.orgId);
      items.add(f.itemId);
    }
    if (focus.orgId) orgs.add(focus.orgId);
    if (focus.itemId) items.add(focus.itemId);
    return { orgs, items };
  }, [focus, board.flows, status]);

  const orgIndex = new Map(board.orgs.map((o, n) => [o.org.id, n]));
  const draftFill = (orgId: string) =>
    `url(#alloc-draft-${orgIndex.get(orgId) ?? 0})`;
  const pooled = board.orgs.reduce((a, o) => a + o.contributed, ZERO);
  const allocated = board.orgs.reduce((a, o) => a + shown(o, status), ZERO);
  const lit = (s: Segment) =>
    !focus ||
    ((!focus.orgId || s.orgId === focus.orgId) &&
      (!focus.itemId || s.itemId === focus.itemId));
  const dimOrg = (id: string) => linked !== null && !linked.orgs.has(id);
  const dimItem = (id: string) => linked !== null && !linked.items.has(id);

  function point(event: PointerEvent, segment: Segment) {
    const box = boxRef.current?.getBoundingClientRect();
    if (!box) return;
    setFocus({ orgId: segment.orgId, itemId: segment.itemId });
    setTip({
      x: event.clientX - box.left,
      y: event.clientY - box.top,
      segment,
    });
  }

  const empty = !board.orgs.length || !board.items.length;

  return (
    <div className="grid gap-3 rounded-sm border border-border bg-card p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="font-mono text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
          Flow
        </h3>
        <Legend />
      </div>

      <div
        ref={boxRef}
        className="relative"
        onPointerLeave={() => (setFocus(null), setTip(null))}
      >
        {empty ? (
          <p className="rounded-sm border border-dashed border-border px-5 py-10 text-center text-sm text-muted-foreground">
            {!board.items.length
              ? "No request in this event asks for this."
              : "No organization has declared this stock to the event yet."}
          </p>
        ) : view ? (
          <>
            <svg
              key={`${board.lane.key}:${status}`}
              width={width}
              height={view.height}
              role="img"
              aria-label={`${amount(allocated, unit)} of a ${amount(pooled, unit)} stock allocated across ${board.items.length} request items. The matrix lists every allocation.`}
              className="block motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-300"
            >
              <defs>
                {board.orgs.map((o, n) => (
                  <pattern
                    key={o.org.id}
                    id={`alloc-draft-${n}`}
                    width="6"
                    height="6"
                    patternUnits="userSpaceOnUse"
                    patternTransform="rotate(45)"
                  >
                    <rect
                      width="6"
                      height="6"
                      fill={o.color}
                      fillOpacity="0.16"
                    />
                    <rect
                      width="2.5"
                      height="6"
                      fill={o.color}
                      fillOpacity="0.6"
                    />
                  </pattern>
                ))}
                <pattern
                  id="shortfall-hatch"
                  width="5"
                  height="5"
                  patternUnits="userSpaceOnUse"
                  patternTransform="rotate(-45)"
                >
                  <rect
                    width="1.25"
                    height="5"
                    className="fill-destructive/25"
                  />
                </pattern>
              </defs>

              {/* Ribbons, behind the nodes. */}
              <g>
                {view.segments.map((s) => {
                  const fill =
                    s.kind === "draft"
                      ? draftFill(s.orgId)
                      : orgById.get(s.orgId)?.color;
                  return (
                    <g
                      key={s.key}
                      opacity={lit(s) ? 1 : 0.1}
                      className="cursor-pointer transition-opacity duration-150"
                      onPointerMove={(e) => point(e, s)}
                      onPointerLeave={() => setTip(null)}
                    >
                      <path
                        d={band(
                          view.leftX + STOCK_W,
                          s.yL,
                          view.rightX,
                          s.yR,
                          s.w,
                        )}
                        fill={fill}
                        fillOpacity={s.kind === "approved" ? 0.6 : 1}
                      />
                    </g>
                  );
                })}
              </g>

              {/* The stock: one bar, a band per organization, its allocated part solid. */}
              {board.orgs.map((o, n) => {
                const node = view.left[n];
                const used = Math.min(
                  node.h,
                  toNumber(shown(o, status)) * view.k,
                );
                return (
                  <g
                    key={o.org.id}
                    opacity={dimOrg(o.org.id) ? 0.25 : 1}
                    className="transition-opacity duration-150"
                  >
                    <rect
                      x={view.leftX}
                      y={node.y}
                      width={STOCK_W}
                      height={node.h}
                      fill={o.color}
                      fillOpacity={0.2}
                    />
                    <rect
                      x={view.leftX}
                      y={node.y}
                      width={STOCK_W}
                      height={used}
                      fill={o.color}
                    />
                    {n > 0 && (
                      <line
                        x1={view.leftX}
                        x2={view.leftX + STOCK_W}
                        y1={node.y}
                        y2={node.y}
                        className="stroke-card"
                        strokeWidth={1.5}
                      />
                    )}
                  </g>
                );
              })}
              {board.orgs.length > 0 && (
                <rect
                  x={view.leftX - 0.5}
                  y={view.left[0].y - 0.5}
                  width={STOCK_W + 1}
                  height={
                    view.left[view.left.length - 1].y +
                    view.left[view.left.length - 1].h -
                    view.left[0].y +
                    1
                  }
                  rx={3}
                  fill="none"
                  className="stroke-border"
                />
              )}

              {/* Requests: the node is the target; what's covered fills it, the rest is the shortfall. */}
              {board.items.map((i, n) => {
                const node = view.right[n];
                const filled = Math.min(
                  node.h,
                  toNumber(coveredElsewhere(i, status)) * view.k +
                    view.segments
                      .filter((s) => s.itemId === i.item.id)
                      .reduce((a, s) => a + s.w, 0),
                );
                const short = shortfall(i) > ZERO;
                return (
                  <g
                    key={i.item.id}
                    opacity={dimItem(i.item.id) ? 0.25 : 1}
                    className="transition-opacity duration-150"
                  >
                    <rect
                      x={view.rightX}
                      y={node.y}
                      width={NODE_W}
                      height={node.h}
                      rx={2}
                      className="fill-muted"
                    />
                    {coveredElsewhere(i, status) > ZERO && (
                      <rect
                        x={view.rightX}
                        y={node.y}
                        width={NODE_W}
                        height={toNumber(coveredElsewhere(i, status)) * view.k}
                        className="fill-muted-foreground/45"
                      />
                    )}
                    {view.segments
                      .filter((s) => s.itemId === i.item.id)
                      .map((s) => (
                        <rect
                          key={s.key}
                          x={view.rightX}
                          y={s.yR}
                          width={NODE_W}
                          height={s.w}
                          fill={
                            s.kind === "draft"
                              ? draftFill(s.orgId)
                              : orgById.get(s.orgId)?.color
                          }
                        />
                      ))}
                    {short && node.h - filled > 1 && (
                      <rect
                        x={view.rightX + 0.5}
                        y={node.y + filled + 0.5}
                        width={NODE_W - 1}
                        height={node.h - filled - 1}
                        fill="url(#shortfall-hatch)"
                        strokeDasharray="3 2"
                        className="stroke-destructive/60"
                      />
                    )}
                  </g>
                );
              })}
            </svg>

            {/* Column heads. */}
            <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between font-mono text-[10.5px] tracking-[0.12em] text-muted-foreground uppercase">
              <span
                className="grid normal-case"
                style={{ width: view.labelL + STOCK_W }}
              >
                <span className="tracking-[0.12em] uppercase">Stock</span>
                <span className="tracking-normal text-foreground tabular-nums">
                  {amount(allocated, unit)}{" "}
                  <span className="text-muted-foreground">
                    of {amount(pooled, unit)}
                  </span>
                </span>
              </span>
              <span className="text-right" style={{ width: view.labelR }}>
                Requests
              </span>
            </div>

            {/* Organization labels. */}
            {board.orgs.map((o, n) => {
              const node = view.left[n];
              const over = overCommitted(o);
              return (
                <button
                  key={o.org.id}
                  type="button"
                  onPointerEnter={() => setFocus({ orgId: o.org.id })}
                  onFocus={() => setFocus({ orgId: o.org.id })}
                  onBlur={() => setFocus(null)}
                  className={cn(
                    "absolute grid content-center gap-0.5 rounded-sm pr-2.5 text-right transition-opacity duration-150 focus-visible:outline-2 focus-visible:outline-ring",
                    dimOrg(o.org.id) && "opacity-35",
                  )}
                  style={{
                    left: 0,
                    top: node.y + node.h / 2 - MIN_H / 2,
                    height: MIN_H,
                    width: view.labelL,
                  }}
                >
                  <span className="flex min-w-0 items-center justify-end gap-1.5 text-[13px] font-semibold text-foreground">
                    <span className="truncate">{o.org.name}</span>
                    <EntityAvatar
                      url={o.org.logoUrl}
                      id={o.org.id}
                      name={o.org.name}
                      size={16}
                      kind="organization"
                    />
                  </span>
                  <span
                    className={cn(
                      "truncate font-mono text-[11px] tabular-nums",
                      over > ZERO
                        ? "text-amber-700 dark:text-amber-400"
                        : "text-muted-foreground",
                    )}
                  >
                    {over > ZERO
                      ? `⚠ ${amount(over, unit)} over stock`
                      : `${amount(shown(o, status), unit)} / ${amount(o.contributed, unit)}`}
                  </span>
                </button>
              );
            })}

            {/* Request labels. */}
            {board.items.map((i, n) => {
              const node = view.right[n];
              const short = shortfall(i);
              return (
                <button
                  key={i.item.id}
                  type="button"
                  onPointerEnter={() => setFocus({ itemId: i.item.id })}
                  onFocus={() => setFocus({ itemId: i.item.id })}
                  onBlur={() => setFocus(null)}
                  className={cn(
                    "absolute grid content-center gap-0.5 rounded-sm pl-2.5 text-left transition-opacity duration-150 focus-visible:outline-2 focus-visible:outline-ring",
                    dimItem(i.item.id) && "opacity-35",
                  )}
                  style={{
                    left: view.rightX + NODE_W,
                    top: node.y + node.h / 2 - MIN_H / 2,
                    height: MIN_H,
                    width: view.labelR,
                  }}
                >
                  <span
                    className="truncate text-[13px] font-semibold text-foreground"
                    title={i.request.title}
                  >
                    <span className="font-mono text-[11px] font-normal text-muted-foreground tabular-nums">
                      {requestRef(i.request.id)}
                    </span>{" "}
                    {i.item.description}
                  </span>
                  <span className="truncate font-mono text-[11px] text-muted-foreground tabular-nums">
                    {short > ZERO ? (
                      <span className="text-destructive">
                        −{amount(short, board.lane.unit)} short
                      </span>
                    ) : (
                      <span>Covered</span>
                    )}
                    {" · "}
                    {i.request.location.area ?? i.request.location.name}
                  </span>
                </button>
              );
            })}

            {tip && (
              <TipCard
                tip={tip}
                width={width}
                orgName={
                  orgById.get(tip.segment.orgId)?.org.name ?? "An organization"
                }
                requestTitle={(() => {
                  const i = itemById.get(tip.segment.itemId);
                  return i
                    ? `${requestRef(i.request.id)} ${i.item.description}`
                    : "a request";
                })()}
                target={itemById.get(tip.segment.itemId)?.target ?? ZERO}
                unit={unit}
              />
            )}
          </>
        ) : (
          <div className="h-72" />
        )}
      </div>
    </div>
  );
}

function TipCard({
  tip,
  width,
  orgName,
  requestTitle,
  target,
  unit,
}: {
  tip: NonNullable<Tip>;
  width: number;
  orgName: string;
  requestTitle: string;
  target: bigint;
  unit: string;
}) {
  const { segment } = tip;
  const flip = tip.x > width - 260;
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute z-10 grid w-60 gap-1 rounded-sm border border-border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md"
      style={{ top: tip.y + 14, left: flip ? tip.x - 252 : tip.x + 14 }}
    >
      <span className="font-mono text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
        {segment.kind === "draft"
          ? "Proposal · draft"
          : "Allocation · approved ✓"}
      </span>
      <span className="font-medium text-foreground">
        {orgName} → {requestTitle}
      </span>
      <span className="font-mono tabular-nums">
        {amount(segment.value, unit)}{" "}
        <span className="text-muted-foreground">
          ({percent(segment.value, target)}% of the request)
        </span>
      </span>
    </div>
  );
}

function Legend() {
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
      <li className="inline-flex items-center gap-1.5">
        <span
          className="h-2.5 w-4 rounded-[2px] bg-foreground/55"
          aria-hidden="true"
        />
        Approved
      </li>
      <li className="inline-flex items-center gap-1.5">
        <span
          className="h-2.5 w-4 rounded-[2px] bg-[repeating-linear-gradient(45deg,var(--color-foreground)_0_2px,transparent_2px_5px)] opacity-60"
          aria-hidden="true"
        />
        Draft
      </li>
      <li className="inline-flex items-center gap-1.5">
        <span
          className="h-2.5 w-4 rounded-[2px] border border-dashed border-destructive/60 bg-destructive/10"
          aria-hidden="true"
        />
        Short
      </li>
    </ul>
  );
}
