"use client";

import "maplibre-gl/dist/maplibre-gl.css";

import { CategoryChip } from "@/components/display/category-chip";
import { EntityAvatar } from "@/components/display/entity-avatar";
import { styleUrl } from "@/components/display/malaysia-map/map-style";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { useTheme } from "next-themes";
import type { EventDetail } from "@/lib/api";
import { formatQuantity, fromMilli } from "@/lib/quantity";
import { cn } from "@/lib/utils";
import { Dialog } from "@base-ui/react/dialog";
import {
  ArrowUpRightIcon,
  ChevronRightIcon,
  ChevronsDownIcon,
  ChevronsUpIcon,
  LayersIcon,
  LocateFixedIcon,
  RotateCcwIcon,
  RotateCwIcon,
  XIcon,
} from "lucide-react";
import type { Map as MapLibreMap } from "maplibre-gl";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  amount,
  percent,
  ZERO,
  type Board,
} from "../../../lib/allocation-board";
import type { EventOrganization } from "../../../lib/org-colors";
import {
  buildRelief,
  nearbyUntapped,
  type Depot,
  type ReliefModel,
  type Tower,
  type Tray,
  type Zone,
} from "../../../lib/relief-model";
import {
  PALETTES,
  ReliefLayer,
  type Focus,
  type Palette,
  type Layers,
  type Pick,
} from "./relief-layer";

export type ReliefModalProps = {
  /** One board per category and unit of the event, every category. */
  boards: Board[];
  event: EventDetail;
  organizations: EventOrganization[];
  colorOf: (orgId: string) => string;
  missionStatus: ReadonlyMap<string, string>;
  onClose: () => void;
  /** "Open in ledger": close and bring that request item into view. */
  onOpenItem: (itemId: string) => void;
};

const ALL = "all";
// Elevation for the hill shading: public tiles, fetched by tile number only.
const DEM =
  "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png";

type Toggles = Layers & { labels: boolean; terrain: boolean };
const TOGGLES: { key: keyof Toggles; label: string }[] = [
  { key: "arcs", label: "Supply arcs" },
  { key: "labels", label: "Labels" },
  { key: "rings", label: "Capacity rings" },
  { key: "untapped", label: "Organizations with unused stock" },
  { key: "grey", label: "Organizations with no matching stock" },
  { key: "terrain", label: "Hills and buildings" },
];

const pct = (v: number) => `${Math.round(v * 100)}%`;
const qty = (v: bigint) => formatQuantity(fromMilli(v));
const STATE = {
  elsewhere: "covered by other means",
  completed: "delivered",
  committed: "on the way",
  proposing: "proposed",
} as const;

const focusOf = (pick: Pick | null): Focus => {
  if (!pick) return null;
  switch (pick.type) {
    case "zone":
      return { zoneId: pick.zoneId };
    case "tray":
      return { requestId: pick.requestId };
    case "tower":
      return { itemId: pick.itemId };
    case "block":
      return pick.orgId
        ? { itemId: pick.itemId, orgId: pick.orgId }
        : { itemId: pick.itemId };
    case "depot":
      return { orgId: pick.orgId };
    case "arc":
      return { orgId: pick.arc.orgId, itemId: pick.arc.itemId };
  }
};

/**
 * The allocation map (2026-12-16): the event's need and stock as light on a night map, in a window over the dimmed
 * page, in the app's theme (light on dark at night, ink on paper by day). Each request is a ring gauge on the ground (a ring per item, filled by
 * organization) under a beam of light; each organization is a crystal over a ring of what it has given and still has;
 * arcs of light join the two. One picture at every zoom, which you can turn and tilt. Looking only: allocating stays
 * in the ledger, which "Open in ledger" returns to.
 */
export function ReliefModal({
  boards,
  event,
  organizations,
  colorOf,
  missionStatus,
  onClose,
  onOpenItem,
}: ReliefModalProps) {
  const still = useReducedMotion();
  const { resolvedTheme } = useTheme();
  const dark = resolvedTheme !== "light";
  const pal = dark ? PALETTES.dark : PALETTES.light;

  const [category, setCategory] = useState(ALL);
  const [toggles, setToggles] = useState<Toggles>({
    arcs: true,
    labels: true,
    rings: true,
    untapped: true,
    grey: true,
    terrain: true,
  });
  const [selected, setSelected] = useState<Pick | null>(null);
  const [tip, setTip] = useState<{ x: number; y: number; pick: Pick } | null>(
    null,
  );
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  const categories = useMemo(
    () =>
      [...new Map(boards.map((b) => [b.lane.code, b.lane.name])).entries()].map(
        ([value, label]) => ({ value, label }),
      ),
    [boards],
  );
  const model = useMemo(
    () =>
      buildRelief({
        boards:
          category === ALL
            ? boards
            : boards.filter((b) => b.lane.code === category),
        event,
        organizations,
        colorOf,
        missionStatus,
      }),
    [boards, category, event, organizations, colorOf, missionStatus],
  );

  // The window's contents mount a moment after this component does, so the map waits for its element.
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const layerRef = useRef<ReliefLayer | null>(null);
  const labelEls = useRef(new Map<string, HTMLElement>());
  const idle = useRef(true);
  const latest = useRef({ model, selected });
  useEffect(() => {
    latest.current = { model, selected };
  });

  const label = useCallback(
    (id: string) => (el: HTMLElement | null) => {
      if (el) {
        labelEls.current.set(id, el);
        layerRef.current?.labels.set(id, el);
      } else {
        labelEls.current.delete(id);
        layerRef.current?.labels.delete(id);
      }
    },
    [],
  );

  const frame = useCallback(
    (map: MapLibreMap, m: ReliefModel, animate: boolean) => {
      map.fitBounds(m.bounds, {
        padding: { top: 120, bottom: 110, left: 230, right: 110 },
        maxZoom: 15.5,
        pitch: 58,
        bearing: -18,
        duration: animate ? 1800 : 0,
        essential: true,
      });
    },
    [],
  );

  // The map and its 3D layer live as long as the window does.
  useEffect(() => {
    let cancelled = false;
    let map: MapLibreMap | undefined;
    let spin = 0;
    let observer: ResizeObserver | undefined;
    if (!host) return;
    import("maplibre-gl")
      .then((lib) => {
        if (cancelled || !host) return;
        const first = latest.current.model;
        map = new lib.Map({
          container: host,
          style: styleUrl(dark),
          bounds: first.bounds,
          fitBoundsOptions: { padding: 140, maxZoom: 13.5 },
          pitch: 0,
          maxPitch: 80,
          minZoom: 5,
          maxZoom: 19.5,
          attributionControl: { compact: true },
        });
        mapRef.current = map;
        // Turning and tilting: right-drag or Ctrl-drag, two fingers on touch, or the compass (drag it, or click to face north).
        map.addControl(
          new lib.NavigationControl({ visualizePitch: true, showZoom: true }),
          "bottom-right",
        );
        map.keyboard.enable();
        map.touchZoomRotate.enableRotation();
        map.touchPitch.enable();
        observer = new ResizeObserver(() => map?.resize());
        observer.observe(host);
        const created = map;
        created.on("error", () => {});
        created.once("style.load", () => {
          if (cancelled) return;
          tint(created, dark);
          dress(created, dark);
          const layer = new ReliefLayer(first, pal, still);
          for (const [id, el] of labelEls.current) layer.labels.set(id, el);
          layerRef.current = layer;
          created.addLayer(layer);
          setReady(true);
          frame(created, first, !still);
          // A slow turn until the viewer takes over.
          if (!still) {
            const turn = () => {
              if (cancelled || !idle.current) return;
              if (!created.isMoving() || created.isRotating())
                created.setBearing(created.getBearing() + 0.035);
              spin = requestAnimationFrame(turn);
            };
            window.setTimeout(() => {
              if (!cancelled && idle.current)
                spin = requestAnimationFrame(turn);
            }, 2400);
          }
        });
        const stop = () => {
          idle.current = false;
          cancelAnimationFrame(spin);
        };
        for (const name of ["mousedown", "wheel", "touchstart"] as const)
          created.on(name, stop);

        let pending = 0;
        created.on("mousemove", (e) => {
          cancelAnimationFrame(pending);
          pending = requestAnimationFrame(() => {
            const layer = layerRef.current;
            if (!layer || created.isMoving()) return setTip(null);
            const pick = layer.pick(e.point.x, e.point.y);
            created.getCanvas().style.cursor = pick ? "pointer" : "";
            setTip(pick ? { x: e.point.x, y: e.point.y, pick } : null);
            if (!latest.current.selected) layer.setFocus(focusOf(pick));
          });
        });
        created.on("mouseout", () => setTip(null));
        created.on("click", (e) => {
          const layer = layerRef.current;
          if (!layer) return;
          const pick = layer.pick(e.point.x, e.point.y);
          setSelected(pick);
          layer.setFocus(focusOf(pick));
          const view = pick && layer.viewOf(pick);
          if (view)
            created.flyTo({
              ...view,
              pitch: 60,
              duration: still ? 0 : 1400,
              essential: true,
            });
        });
      })
      .catch(() => setFailed(true));
    return () => {
      cancelled = true;
      cancelAnimationFrame(spin);
      observer?.disconnect();
      layerRef.current?.dispose();
      layerRef.current = null;
      map?.remove();
      mapRef.current = null;
    };
    // Created once per element: the theme and motion setting are read when the window opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [host]);

  // A new picture (another category): redraw, and frame it again.
  const drawn = useRef(model);
  useEffect(() => {
    if (!ready || drawn.current === model) return;
    drawn.current = model;
    layerRef.current?.setModel(model);
    if (mapRef.current) frame(mapRef.current, model, !still);
  }, [ready, model, frame, still]);

  useEffect(() => {
    if (!ready) return;
    layerRef.current?.setLayers(toggles);
    const map = mapRef.current;
    for (const id of ["relief-hillshade", "relief-buildings"])
      if (map?.getLayer(id))
        map.setLayoutProperty(
          id,
          "visibility",
          toggles.terrain ? "visible" : "none",
        );
  }, [ready, toggles]);

  const reset = () => {
    setSelected(null);
    layerRef.current?.setFocus(null);
    if (mapRef.current) frame(mapRef.current, model, !still);
  };
  const select = (pick: Pick | null) => {
    setSelected(pick);
    layerRef.current?.setFocus(focusOf(pick));
    const view = pick && layerRef.current?.viewOf(pick);
    if (view)
      mapRef.current?.flyTo({ ...view, pitch: 60, duration: still ? 0 : 1400 });
  };

  // Percentages count up as the scene builds.
  const [rise, setRise] = useState(still ? 1 : 0);
  useEffect(() => {
    if (!ready || still) return;
    const from = performance.now() + 500;
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - from) / 1300));
      setRise(1 - (1 - t) ** 3);
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [ready, still]);

  const find = useMemo(() => finder(model), [model]);
  const where = selected && selected.type !== "arc" ? find(selected) : null;

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-70 bg-black/65 duration-300 supports-backdrop-filter:backdrop-blur-sm data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0" />
        <Dialog.Popup className="fixed inset-0 z-70 m-auto flex size-full flex-col overflow-hidden bg-[#eaf0f9] text-foreground dark:bg-[#040816] shadow-[0_0_80px_rgba(40,110,255,0.25)] ring-1 ring-[#3f7dff]/25 outline-none duration-500 sm:h-[90vh] sm:w-[94vw] sm:rounded-xl motion-safe:data-open:animate-in motion-safe:data-open:fade-in-0 motion-safe:data-open:zoom-in-90 data-closed:animate-out data-closed:fade-out-0">
          {/* Title, where you are, and the controls. */}
          <header className="z-10 flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-foreground/10 bg-[#eaf0f9]/85 px-4 dark:bg-[#040816]/85 py-2.5 backdrop-blur-md">
            <div className="grid min-w-0 flex-1 gap-0.5">
              <Dialog.Title className="flex items-center gap-2 font-heading text-lg leading-none font-extrabold uppercase">
                <span
                  className="size-2 rounded-full bg-[#0d9488] shadow-[0_0_10px_#0d9488] dark:bg-[#2fe6c0] dark:shadow-[0_0_10px_#2fe6c0] motion-safe:animate-pulse"
                  aria-hidden="true"
                />
                Relief map
              </Dialog.Title>
              <nav
                aria-label="Where you are"
                className="flex min-w-0 items-center gap-1 font-mono text-[11px] text-muted-foreground"
              >
                <button
                  type="button"
                  onClick={reset}
                  className="truncate hover:text-foreground"
                >
                  {event.event.title}
                </button>
                {where?.zone && (
                  <>
                    <ChevronRightIcon
                      className="size-3 shrink-0"
                      aria-hidden="true"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        select({ type: "zone", zoneId: where.zone!.id })
                      }
                      className="truncate hover:text-foreground"
                    >
                      {where.zone.name}
                    </button>
                  </>
                )}
                {where?.tray && where.zone && (
                  <>
                    <ChevronRightIcon
                      className="size-3 shrink-0"
                      aria-hidden="true"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        select({
                          type: "tray",
                          zoneId: where.zone!.id,
                          requestId: where.tray!.requestId,
                        })
                      }
                      className="shrink-0 hover:text-foreground"
                    >
                      {where.tray.ref}
                    </button>
                  </>
                )}
                {where?.tower && (
                  <>
                    <ChevronRightIcon
                      className="size-3 shrink-0"
                      aria-hidden="true"
                    />
                    <span className="truncate text-foreground">
                      {where.tower.name}
                    </span>
                  </>
                )}
                {where?.depot && (
                  <>
                    <ChevronRightIcon
                      className="size-3 shrink-0"
                      aria-hidden="true"
                    />
                    <span className="truncate text-foreground">
                      {where.depot.name}
                    </span>
                  </>
                )}
              </nav>
            </div>
            <Select
              items={[{ value: ALL, label: "All categories" }, ...categories]}
              value={category}
              onValueChange={(v) => {
                if (!v) return;
                setSelected(null);
                layerRef.current?.setFocus(null);
                setCategory(v);
              }}
            >
              <SelectTrigger
                size="sm"
                aria-label="Category"
                className="min-w-44 rounded-sm"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false}>
                <SelectItem value={ALL}>All categories</SelectItem>
                {categories.map((c) => (
                  <SelectItem key={c.value} value={c.value}>
                    <span className="flex items-center gap-2">
                      <CategoryChip code={c.value} size="sm" />
                      {c.label}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Popover>
              <PopoverTrigger className="inline-flex h-8 items-center gap-1.5 rounded-sm border border-border px-2.5 text-[13px] hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring">
                <LayersIcon className="size-3.5" aria-hidden="true" />
                Layers
              </PopoverTrigger>
              <PopoverContent align="end" className="w-72 gap-1 p-2">
                {TOGGLES.map(({ key, label: text }) => (
                  <label
                    key={key}
                    className="flex cursor-pointer items-center gap-2.5 rounded-sm px-2 py-1.5 text-[13px] hover:bg-muted"
                  >
                    <input
                      type="checkbox"
                      className="size-3.5 accent-foreground"
                      checked={toggles[key]}
                      onChange={(e) =>
                        setToggles({ ...toggles, [key]: e.target.checked })
                      }
                    />
                    {text}
                  </label>
                ))}
              </PopoverContent>
            </Popover>
            <button
              type="button"
              onClick={reset}
              className="inline-flex h-8 items-center gap-1.5 rounded-sm border border-border px-2.5 text-[13px] hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
            >
              <LocateFixedIcon className="size-3.5" aria-hidden="true" />
              Reset view
            </button>
            <Dialog.Close
              aria-label="Close the map"
              className="grid size-8 place-items-center rounded-sm hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
            >
              <XIcon className="size-4" aria-hidden="true" />
            </Dialog.Close>
          </header>

          <div className="relative min-h-0 flex-1">
            <div className={cn("absolute inset-0", MAP_CHROME)}>
              <div ref={setHost} className="size-full" />
            </div>
            {/* The edges fall away into the dark. */}
            <div
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_60%,rgba(234,240,249,0.7)_100%)] dark:bg-[radial-gradient(ellipse_at_center,transparent_55%,rgba(2,5,14,0.75)_100%)]"
              aria-hidden="true"
            />

            {ready && <Stats model={model} rise={rise} pal={pal} />}

            {failed && (
              <p className="absolute inset-0 grid place-items-center px-6 text-center text-sm text-muted-foreground">
                The map couldn&apos;t be drawn on this device. The ledger shows
                the same figures.
              </p>
            )}

            {/* Labels, moved to their place on screen every frame by the 3D layer. */}
            <div
              className={cn(
                "pointer-events-none absolute inset-0 overflow-hidden transition-opacity duration-500",
                (!ready || !toggles.labels) && "opacity-0",
              )}
              aria-hidden="true"
            >
              {model.zones.map((zone) => (
                <ZoneLabels
                  key={zone.id}
                  zone={zone}
                  label={label}
                  pal={pal}
                />
              ))}
              {model.depots.map((depot) => (
                <div
                  key={depot.orgId}
                  ref={label(`depot:${depot.orgId}`)}
                  className="group absolute top-0 left-0 hidden"
                >
                  {/* The picture alone: the name and figures are in the tip and the card. */}
                  <span
                    className={cn(
                      "block rounded-[7px] border-2 bg-white p-px shadow-[0_2px_10px_rgba(40,80,160,0.3)] dark:bg-[#07102a] dark:shadow-[0_0_14px_rgba(40,110,255,0.4)]",
                      depot.state === "none" && "opacity-60",
                    )}
                    style={{
                      borderColor:
                        depot.state === "untapped" ? pal.amber : depot.color,
                    }}
                  >
                    <EntityAvatar
                      url={depot.logoUrl}
                      id={depot.orgId}
                      name={depot.name}
                      size={24}
                      kind="organization"
                    />
                  </span>
                </div>
              ))}
            </div>

            {tip && <Tip tip={tip} model={model} find={find} />}

            {selected && selected.type !== "arc" && (
              <DetailCard
                pick={selected}
                model={model}
                find={find}
                onPick={select}
                onClose={() => select(null)}
                onOpenItem={onOpenItem}
              />
            )}

            {/* Turning and tilting without a right mouse button. */}
            {ready && (
              <div
                role="group"
                aria-label="Turn and tilt the view"
                className={cn(
                  GLASS,
                  "absolute right-14 bottom-9 z-10 flex overflow-hidden",
                )}
              >
                {(
                  [
                    ["Turn left", RotateCcwIcon, 30, 0],
                    ["Turn right", RotateCwIcon, -30, 0],
                    ["Tilt down", ChevronsUpIcon, 0, 12],
                    ["Tilt up", ChevronsDownIcon, 0, -12],
                  ] as const
                ).map(([name, Icon, turn, tilt]) => (
                  <button
                    key={name}
                    type="button"
                    aria-label={name}
                    title={name}
                    onClick={() => {
                      const map = mapRef.current;
                      if (!map) return;
                      idle.current = false;
                      map.easeTo({
                        bearing: map.getBearing() + turn,
                        pitch: Math.min(80, Math.max(0, map.getPitch() + tilt)),
                        duration: still ? 0 : 450,
                      });
                    }}
                    className="grid size-8 place-items-center text-[#33456e] not-first:border-l not-first:border-foreground/10 hover:bg-foreground/10 dark:text-[#c9d8f5] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                  >
                    <Icon className="size-4" aria-hidden="true" />
                  </button>
                ))}
              </div>
            )}

            {/* What the shapes and colours mean, and how to move. */}
            <div
              className={cn(
                GLASS,
                "pointer-events-none absolute bottom-3 left-3 grid max-w-[calc(100%-5rem)] gap-1.5 px-3 py-2",
              )}
            >
              <ul className="flex flex-wrap items-center gap-x-3.5 gap-y-1 font-mono text-[10.5px] text-[#4a5f8a] dark:text-[#9db4de]">
                <li className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                  <Shape kind="request" color={pal.ink} />
                  Request: a ring per item, under a beam
                </li>
                <li className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                  <Shape kind="org" color={pal.ink} />
                  Organization: a crystal on a six-sided block
                </li>
              </ul>
              <ul className="flex flex-wrap gap-x-3.5 gap-y-1 font-mono text-[10.5px] text-[#4a5f8a] dark:text-[#9db4de]">
                <Key color={pal.short} text="An item nobody covers" />
                <Key color={pal.part} text="Part covered" />
                <Key color={pal.covered} text="Covered" />
                <Key
                  color={pal.track}
                  text="Empty part of a ring: still short"
                />
              </ul>
              <p className="text-[10.5px] text-[#5f7299] dark:text-[#6f86b3]">
                Drag to move · Right-drag, Ctrl-drag or the turn buttons to
                rotate and tilt · Scroll to zoom
              </p>
            </div>

            {(model.capped.towers > 0 ||
              model.capped.depots > 0 ||
              model.unplaced.length > 0) && (
              <p
                className={cn(
                  GLASS,
                  "absolute right-14 bottom-20 max-w-sm px-3 py-2 text-[11px] text-[#4a5f8a] dark:text-[#9db4de]",
                )}
              >
                {model.capped.towers > 0 &&
                  `Showing the ${model.zones.flatMap((z) => z.trays.flatMap((t) => t.towers)).length} items furthest from covered; ${model.capped.towers} more are in the ledger. `}
                {model.capped.depots > 0 &&
                  `${model.capped.depots} more organizations are not drawn. `}
                {model.unplaced.length > 0 &&
                  `No site on record for ${model.unplaced.join(", ")}.`}
              </p>
            )}
          </div>

          <DataTable model={model} />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// Dark glass with a blue edge: every floating piece of the map's chrome.
const GLASS =
  "rounded-md border border-[#3f7dff]/25 bg-white/75 shadow-[0_8px_28px_rgba(40,80,160,0.16)] backdrop-blur-md dark:bg-[#07102a]/75 dark:shadow-[0_0_24px_rgba(40,110,255,0.14)]";
const CHIP =
  "inline-flex items-center border border-[#3f7dff]/35 bg-white/85 text-[11px] leading-tight font-medium whitespace-nowrap text-[#14254d] shadow-[0_2px_10px_rgba(40,80,160,0.2)] backdrop-blur-sm dark:bg-[#07102a]/80 dark:text-[#e3ecff] dark:shadow-[0_0_14px_rgba(40,110,255,0.28)]";
// MapLibre's own buttons (compass, zoom), brought into the night.
const MAP_CHROME =
  "[&_.maplibregl-ctrl-group]:border [&_.maplibregl-ctrl-group]:border-[#3f7dff]/30 [&_.maplibregl-ctrl-group]:bg-white/85 [&_.maplibregl-ctrl-group]:shadow-[0_4px_18px_rgba(40,80,160,0.2)] dark:[&_.maplibregl-ctrl-group]:bg-[#07102a]/85 dark:[&_.maplibregl-ctrl-group]:shadow-[0_0_18px_rgba(40,110,255,0.25)] dark:[&_.maplibregl-ctrl-group_button+button]:border-white/10 dark:[&_.maplibregl-ctrl-icon]:invert [&_.maplibregl-ctrl-attrib]:bg-white/70! [&_.maplibregl-ctrl-attrib]:text-[#5f7299]! [&_.maplibregl-ctrl-attrib_a]:text-[#3d5a94]! dark:[&_.maplibregl-ctrl-attrib]:bg-[#07102a]/80! dark:[&_.maplibregl-ctrl-attrib]:text-[#6f86b3]! dark:[&_.maplibregl-ctrl-attrib_a]:text-[#8fb0e6]! dark:[&_.maplibregl-ctrl-attrib-button]:invert";

/** The two shapes on the map, drawn small: a request is round, an organization six-sided. */
function Shape({ kind, color }: { kind: "request" | "org"; color: string }) {
  return (
    <svg viewBox="0 0 14 14" className="size-3.5 shrink-0" aria-hidden="true">
      {kind === "request" ? (
        <>
          <circle
            cx="7"
            cy="7"
            r="5.2"
            fill="none"
            stroke={color}
            strokeWidth="2"
          />
          <circle cx="7" cy="7" r="1.6" fill={color} />
        </>
      ) : (
        <path d="M7 1 12.2 4v6L7 13 1.8 10V4Z" fill={color} />
      )}
    </svg>
  );
}

function Key({ color, text }: { color: string; text: string }) {
  return (
    <li className="inline-flex items-center gap-1.5">
      <span
        className="size-2 rounded-full"
        style={{ backgroundColor: color, boxShadow: `0 0 8px ${color}` }}
      />
      {text}
    </li>
  );
}

/** The event at a glance, down the left edge. */
function Stats({
  model,
  rise,
  pal,
}: {
  model: ReliefModel;
  rise: number;
  pal: Palette;
}) {
  const items = model.zones.flatMap((z) => z.trays.flatMap((t) => t.towers));
  const covered = items.length
    ? items.reduce((a, t) => a + t.coverage, 0) / items.length
    : 0;
  const tiles: { label: string; value: string; color: string }[] = [
    { label: "Covered", value: pct(covered * rise), color: pal.covered },
    {
      label: "Requests",
      value: String(
        Math.round(model.zones.reduce((a, z) => a + z.trays.length, 0) * rise),
      ),
      color: pal.ink,
    },
    {
      label: "Items nobody covers",
      value: String(
        Math.round(items.filter((t) => t.coverage === 0).length * rise),
      ),
      color: pal.short,
    },
    {
      label: "Organizations giving",
      value: String(
        Math.round(
          model.depots.filter((d) => d.state === "active").length * rise,
        ),
      ),
      color: pal.zone,
    },
    {
      label: "With unused stock",
      value: String(
        Math.round(
          model.depots.filter((d) => d.state === "untapped").length * rise,
        ),
      ),
      color: pal.amber,
    },
  ];
  return (
    <dl className="pointer-events-none absolute top-3 left-3 z-10 grid w-40 gap-1.5 max-sm:hidden motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-left-4">
      {tiles.map((t) => (
        <div key={t.label} className={cn(GLASS, "grid gap-0.5 px-3 py-2")}>
          <dt className="font-mono text-[9.5px] tracking-[0.12em] text-[#5f7299] uppercase dark:text-[#6f86b3]">
            {t.label}
          </dt>
          <dd
            className="font-heading text-2xl leading-none tabular-nums"
            style={{ color: t.color, textShadow: `0 0 14px ${t.color}66` }}
          >
            {t.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** A label per request at a place, its ID alone; the 3D layer moves them. */
const stateColor = (tray: Zone["trays"][number], pal: Palette) =>
  tray.towers.some((t) => t.coverage === 0)
    ? pal.short
    : tray.coverage < 1
      ? pal.part
      : pal.covered;

function ZoneLabels({
  zone,
  label,
  pal,
}: {
  pal: Palette;
  zone: Zone;
  label: (id: string) => (el: HTMLElement | null) => void;
}) {
  return (
    <>
      {zone.trays.map((tray) => (
        <div
          key={tray.requestId}
          ref={label(`tray:${tray.requestId}`)}
          className="group absolute top-0 left-0 hidden"
        >
          <span className={cn(CHIP, "gap-1.5 rounded-full py-0.5 pr-2 pl-1.5")}>
            <Shape kind="request" color={stateColor(tray, pal)} />
            <span className="font-mono text-[10.5px] font-semibold">
              {tray.ref}
            </span>
          </span>
        </div>
      ))}
    </>
  );
}

type Found = { zone?: Zone; tray?: Tray; tower?: Tower; depot?: Depot };

/** Look a pick up in the model. */
function finder(model: ReliefModel) {
  return (pick: Pick): Found => {
    if (pick.type === "depot")
      return { depot: model.depots.find((d) => d.orgId === pick.orgId) };
    if (pick.type === "arc") {
      const depot = model.depots.find((d) => d.orgId === pick.arc.orgId);
      const zone = model.zones.find((z) => z.id === pick.arc.zoneId);
      const tray = zone?.trays.find((t) => t.requestId === pick.arc.requestId);
      const tower = tray?.towers.find((t) => t.itemId === pick.arc.itemId);
      return { depot, zone, tray, tower };
    }
    const zone = model.zones.find((z) => z.id === pick.zoneId);
    if (pick.type === "zone") return { zone };
    const tray = zone?.trays.find((t) => t.requestId === pick.requestId);
    if (pick.type === "tray") return { zone, tray };
    return {
      zone,
      tray,
      tower: tray?.towers.find((t) => t.itemId === pick.itemId),
    };
  };
}

function Tip({
  tip,
  model,
  find,
}: {
  tip: { x: number; y: number; pick: Pick };
  model: ReliefModel;
  find: (pick: Pick) => Found;
}) {
  const { pick } = tip;
  const f = find(pick);
  let title = "";
  let lines: string[] = [];
  if (pick.type === "zone" && f.zone) {
    title = f.zone.name;
    lines = [
      `${f.zone.trays.length} ${f.zone.trays.length === 1 ? "request" : "requests"} · ${pct(f.zone.coverage)} covered`,
    ];
  } else if (pick.type === "tray" && f.tray) {
    title = `${f.tray.ref} ${f.tray.title}`;
    lines = f.tray.towers.map((t) => `${t.name}: ${pct(t.coverage)}`);
  } else if (pick.type === "tower" && f.tower) {
    title = f.tower.name;
    lines = [
      `${qty(f.tower.filled)} of ${amount(f.tower.target, f.tower.unit)} · ${pct(f.tower.coverage)}`,
      f.tower.short > ZERO
        ? `${amount(f.tower.short, f.tower.unit)} still short`
        : "Covered",
    ];
  } else if (pick.type === "block" && f.tower) {
    const b = f.tower.blocks.find((x) => x.key === pick.blockKey);
    title = b?.orgName ?? f.tower.name;
    lines = b
      ? [
          `${amount(b.value, f.tower.unit)} ${STATE[b.kind]}`,
          `${pct(b.share)} of ${f.tower.name}`,
        ]
      : [];
  } else if (pick.type === "depot" && f.depot) {
    title = f.depot.name;
    lines = f.depot.sectors.length
      ? f.depot.sectors.map(
          (s) =>
            `${s.name}: ${qty(s.remaining)} of ${amount(s.contributed, s.unit)} left`,
        )
      : ["No stock in the categories shown"];
  } else if (pick.type === "arc" && f.tower) {
    const b = f.tower.blocks.find((x) => x.key === pick.arc.blockKey);
    title = `${f.depot?.name ?? "An organization"} → ${f.tower.name}`;
    lines = b ? [`${amount(b.value, f.tower.unit)} ${STATE[b.kind]}`] : [];
  }
  if (!title) return null;
  void model;
  return (
    <div
      className={cn(
        GLASS,
        "pointer-events-none absolute z-10 max-w-64 px-2.5 py-1.5 text-[12px]",
      )}
      style={{ left: tip.x + 14, top: tip.y + 14 }}
    >
      <p className="font-semibold text-foreground">{title}</p>
      {lines.map((l) => (
        <p key={l} className="font-mono text-[11px] text-muted-foreground">
          {l}
        </p>
      ))}
    </div>
  );
}

const eyebrow =
  "font-mono text-[10px] tracking-[0.12em] text-muted-foreground uppercase";

function Bar({ tower }: { tower: Tower }) {
  return (
    <div className="flex h-2.5 w-full overflow-hidden rounded-[3px] bg-muted">
      {tower.blocks.map((b) => (
        <span
          key={b.key}
          className="h-full"
          style={{
            width: `${b.share * 100}%`,
            backgroundColor: b.color,
            opacity:
              b.kind === "proposing" ? 0.45 : b.kind === "committed" ? 0.7 : 1,
          }}
        />
      ))}
    </div>
  );
}

/** The floating card for whatever was clicked: an organization, a location, a request or an item. */
function DetailCard({
  pick,
  model,
  find,
  onPick,
  onClose,
  onOpenItem,
}: {
  pick: Exclude<Pick, { type: "arc" }>;
  model: ReliefModel;
  find: (pick: Pick) => Found;
  onPick: (pick: Pick | null) => void;
  onClose: () => void;
  onOpenItem: (itemId: string) => void;
}) {
  const { zone, tray, tower, depot } = find(pick);
  const ledger = (itemId: string | undefined) =>
    itemId && (
      <button
        type="button"
        onClick={() => onOpenItem(itemId)}
        className="inline-flex items-center gap-1 justify-self-start rounded-sm border border-border px-2.5 py-1.5 text-[13px] font-medium hover:bg-foreground hover:text-background focus-visible:outline-2 focus-visible:outline-ring"
      >
        Open in ledger
        <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
      </button>
    );

  let body: React.ReactNode = null;
  let heading = "";
  let sub = "";

  if (pick.type === "depot" && depot) {
    heading = depot.name;
    sub =
      depot.state === "active"
        ? `Giving · held at ${depot.sites.join(", ")}`
        : depot.state === "untapped"
          ? `Has stock nobody has asked for · ${depot.sites.join(", ")}`
          : "No stock in the categories shown";
    const gives = model.arcs.filter((a) => a.orgId === depot.orgId);
    const towers = model.zones.flatMap((z) =>
      z.trays.flatMap((t) => t.towers.map((tw) => ({ z, t, tw }))),
    );
    body = (
      <>
        <section className="grid gap-2">
          <h4 className={eyebrow}>Declared stock</h4>
          {depot.sectors.length === 0 && (
            <p className="text-[12px] text-muted-foreground">Nothing here.</p>
          )}
          {depot.sectors.map((s) => (
            <div key={s.key} className="grid gap-1">
              <p className="flex items-center gap-1.5 text-[13px]">
                <CategoryChip code={s.code} size="sm" />
                <span className="min-w-0 flex-1 truncate">{s.name}</span>
                <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                  {qty(s.remaining)} of {amount(s.contributed, s.unit)} left
                </span>
              </p>
              <div className="flex h-2 overflow-hidden rounded-[3px] bg-muted">
                <span
                  className="h-full"
                  style={{ width: pct(s.given), backgroundColor: depot.color }}
                />
              </div>
              {s.proposed > ZERO && (
                <p className="font-mono text-[10.5px] text-muted-foreground">
                  {amount(s.proposed, s.unit)} proposed, waiting for an answer
                </p>
              )}
            </div>
          ))}
        </section>
        <section className="grid gap-1.5">
          <h4 className={eyebrow}>Gives to</h4>
          {gives.length === 0 && (
            <p className="text-[12px] text-muted-foreground">
              Nothing yet in the categories shown.
            </p>
          )}
          {gives.map((a) => {
            const hit = towers.find((x) => x.tw.itemId === a.itemId);
            const b = hit?.tw.blocks.find((x) => x.key === a.blockKey);
            if (!hit || !b) return null;
            return (
              <button
                key={a.key}
                type="button"
                onClick={() =>
                  onPick({
                    type: "tower",
                    zoneId: hit.z.id,
                    requestId: hit.t.requestId,
                    itemId: hit.tw.itemId,
                  })
                }
                className="flex items-center gap-2 rounded-sm px-1.5 py-1 text-left text-[12px] hover:bg-muted"
              >
                <span className="font-mono text-[10px] text-muted-foreground">
                  {hit.t.ref}
                </span>
                <span className="min-w-0 flex-1 truncate">{hit.tw.name}</span>
                <span className="font-mono text-[11px] tabular-nums">
                  {amount(b.value, hit.tw.unit)}
                </span>
                <span className="text-[10.5px] text-muted-foreground">
                  {STATE[b.kind]}
                </span>
              </button>
            );
          })}
        </section>
        {ledger(gives[0]?.itemId)}
      </>
    );
  } else if (pick.type === "zone" && zone) {
    heading = zone.name;
    sub = `${zone.area ? `${zone.area} · ` : ""}${zone.trays.length} ${zone.trays.length === 1 ? "request" : "requests"} · ${pct(zone.coverage)} covered`;
    body = (
      <section className="grid gap-1.5">
        <h4 className={eyebrow}>Requests here</h4>
        {zone.trays.map((t) => (
          <button
            key={t.requestId}
            type="button"
            onClick={() =>
              onPick({ type: "tray", zoneId: zone.id, requestId: t.requestId })
            }
            className="flex items-center gap-2 rounded-sm px-1.5 py-1.5 text-left text-[12px] hover:bg-muted"
          >
            <span className="font-mono text-[10px] text-muted-foreground">
              {t.ref}
            </span>
            <span className="line-clamp-2 min-w-0 flex-1">{t.title}</span>
            <span className="font-mono text-[11px] tabular-nums">
              {pct(t.coverage)}
            </span>
          </button>
        ))}
      </section>
    );
  } else if (pick.type === "tray" && tray && zone) {
    heading = tray.title;
    sub = `${tray.ref} · ${zone.name} · ${pct(tray.coverage)} covered`;
    body = (
      <>
        <section className="grid gap-2.5">
          <h4 className={eyebrow}>Items</h4>
          {tray.towers.map((t) => (
            <button
              key={t.itemId}
              type="button"
              onClick={() =>
                onPick({
                  type: "tower",
                  zoneId: zone.id,
                  requestId: tray.requestId,
                  itemId: t.itemId,
                })
              }
              className="grid gap-1 rounded-sm px-1.5 py-1 text-left hover:bg-muted"
            >
              <span className="flex items-center gap-1.5 text-[13px]">
                <CategoryChip code={t.categoryCode} size="sm" />
                <span className="min-w-0 flex-1 truncate">{t.name}</span>
                <span className="font-mono text-[11px] tabular-nums">
                  {percent(t.filled, t.target)}%
                </span>
              </span>
              <Bar tower={t} />
              <span className="truncate font-mono text-[10.5px] text-muted-foreground">
                {[...new Set(t.blocks.map((b) => b.orgName))].join(", ") ||
                  "No one yet"}
              </span>
            </button>
          ))}
        </section>
        {ledger(tray.towers[0]?.itemId)}
      </>
    );
  } else if (
    (pick.type === "tower" || pick.type === "block") &&
    tower &&
    zone
  ) {
    heading = tower.name;
    sub = `${tray?.ref ?? ""} · ${tower.categoryName} · ${qty(tower.filled)} of ${amount(tower.target, tower.unit)}`;
    const near = nearbyUntapped(model, tower, zone);
    body = (
      <>
        <section className="grid gap-2">
          <h4 className={eyebrow}>
            Who covers it · {percent(tower.filled, tower.target)}%
          </h4>
          <Bar tower={tower} />
          {tower.blocks.length === 0 && (
            <p className="text-[12px] text-muted-foreground">No one yet.</p>
          )}
          {tower.blocks.map((b) => (
            <p key={b.key} className="flex items-center gap-2 text-[12px]">
              <span
                className="size-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: b.color }}
              />
              <span className="min-w-0 flex-1 truncate">{b.orgName}</span>
              <span className="font-mono text-[11px] tabular-nums">
                {amount(b.value, tower.unit)} · {pct(b.share)}
              </span>
              <span className="w-20 text-right text-[10.5px] text-muted-foreground">
                {STATE[b.kind]}
              </span>
            </p>
          ))}
          {tower.short > ZERO && (
            <p className="text-[12px] text-destructive">
              {amount(tower.short, tower.unit)} still short
            </p>
          )}
        </section>
        <section className="grid gap-1.5">
          <h4 className={eyebrow}>Nearby unused stock</h4>
          {near.length === 0 && (
            <p className="text-[12px] text-muted-foreground">
              No other organization has {tower.categoryName.toLowerCase()} in{" "}
              {tower.unit} left.
            </p>
          )}
          {near.slice(0, 5).map(({ depot: d, sector, km }) => (
            <button
              key={d.orgId}
              type="button"
              onClick={() => onPick({ type: "depot", orgId: d.orgId })}
              className="flex items-center gap-2 rounded-sm px-1.5 py-1 text-left text-[12px] hover:bg-muted"
            >
              <EntityAvatar
                url={d.logoUrl}
                id={d.orgId}
                name={d.name}
                size={16}
                kind="organization"
              />
              <span className="min-w-0 flex-1 truncate">{d.name}</span>
              <span className="font-mono text-[11px] tabular-nums">
                {amount(sector.remaining, sector.unit)}
              </span>
              <span className="w-14 text-right font-mono text-[10.5px] text-muted-foreground tabular-nums">
                {km < 10 ? km.toFixed(1) : Math.round(km)} km
              </span>
            </button>
          ))}
        </section>
        {ledger(tower.itemId)}
      </>
    );
  }
  if (!heading) return null;

  return (
    <aside
      aria-label="Details"
      className={cn(
        GLASS,
        "absolute top-3 right-3 z-10 grid max-h-[calc(100%-5.5rem)] w-[min(22rem,calc(100%-1.5rem))] content-start gap-4 overflow-y-auto bg-white/90 p-4 dark:bg-[#07102a]/90 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-right-4",
      )}
    >
      <header className="grid gap-0.5 pr-7">
        <h3 className="text-[15px] leading-snug font-semibold">{heading}</h3>
        <p className="text-[12px] text-muted-foreground">{sub}</p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close details"
          className="absolute top-3 right-3 grid size-7 place-items-center rounded-sm hover:bg-muted"
        >
          <XIcon className="size-3.5" aria-hidden="true" />
        </button>
      </header>
      {body}
    </aside>
  );
}

/** The same picture as a table, for screen readers. */
function DataTable({ model }: { model: ReliefModel }) {
  return (
    <table className="sr-only">
      <caption>
        Request items by location, how far each is covered and by whom
      </caption>
      <thead>
        <tr>
          <th scope="col">Location</th>
          <th scope="col">Request</th>
          <th scope="col">Item</th>
          <th scope="col">Covered</th>
          <th scope="col">By</th>
        </tr>
      </thead>
      <tbody>
        {model.zones.flatMap((z) =>
          z.trays.flatMap((t) =>
            t.towers.map((tw) => (
              <tr key={tw.itemId}>
                <td>{z.name}</td>
                <td>
                  {t.ref} {t.title}
                </td>
                <td>{tw.name}</td>
                <td>
                  {qty(tw.filled)} of {amount(tw.target, tw.unit)} (
                  {percent(tw.filled, tw.target)}%)
                </td>
                <td>
                  {tw.blocks
                    .map(
                      (b) =>
                        `${b.orgName} ${amount(b.value, tw.unit)} ${STATE[b.kind]}`,
                    )
                    .join("; ") || "No one yet"}
                </td>
              </tr>
            )),
          ),
        )}
      </tbody>
    </table>
  );
}

const TINT = {
  dark: {
    land: "#070d20",
    fill: "#0a1330",
    building: "#0e1a3a",
    water: "#020510",
    shore: "#0a1c40",
    road: "#2b55a8",
    line: "#1b3160",
    text: "#7f9fd6",
    halo: "#040816",
    sky: "#02040c",
    horizon: "#1a4fb8",
    fog: "#0b1c45",
    shadow: "#01030a",
    highlight: "#2a5fd0",
    accent: "#0b1a40",
    block: "#16306e",
  },
  light: {
    land: "#e6edf8",
    fill: "#edf2fa",
    building: "#d9e2f2",
    water: "#b9d2f4",
    shore: "#9dbdeb",
    road: "#aebfdd",
    line: "#c6d3ea",
    text: "#4d628c",
    halo: "#f4f7fc",
    sky: "#a9cbff",
    horizon: "#f4f8ff",
    fog: "#eaf0f9",
    shadow: "#7f97c4",
    highlight: "#ffffff",
    accent: "#bccbe6",
    block: "#c5d3ee",
  },
};

/**
 * Repaint the basemap in the scene's blues, night or day: sea, land, roads as fine lines, quiet labels, and a glow
 * on the horizon. Done layer by layer, by kind, so a style with other layer names still comes out right.
 */
function tint(map: MapLibreMap, dark: boolean) {
  const t = dark ? TINT.dark : TINT.light;
  const paint = (id: string, property: string, value: unknown) => {
    try {
      map.setPaintProperty(id, property, value);
    } catch {
      // A layer that has no such property keeps its own.
    }
  };
  for (const layer of map.getStyle().layers) {
    const source = "source-layer" in layer ? (layer["source-layer"] ?? "") : "";
    const water = /water/.test(layer.id) || /water/.test(source);
    if (layer.type === "background")
      paint(layer.id, "background-color", t.land);
    else if (layer.type === "fill") {
      paint(
        layer.id,
        "fill-color",
        water ? t.water : source === "building" ? t.building : t.fill,
      );
      paint(layer.id, "fill-outline-color", "rgba(0,0,0,0)");
    } else if (layer.type === "line") {
      const road = source === "transportation";
      paint(layer.id, "line-color", water ? t.shore : road ? t.road : t.line);
      paint(layer.id, "line-opacity", road ? 0.75 : 0.5);
    } else if (layer.type === "symbol") {
      paint(layer.id, "text-color", t.text);
      paint(layer.id, "text-halo-color", t.halo);
      paint(layer.id, "text-halo-width", 1.4);
      paint(layer.id, "icon-opacity", 0);
    }
  }
  try {
    map.setSky({
      "sky-color": t.sky,
      "horizon-color": t.horizon,
      "fog-color": t.fog,
      "sky-horizon-blend": 0.7,
      "horizon-fog-blend": 0.8,
      "fog-ground-blend": 0.55,
      "atmosphere-blend": 0.9,
    });
  } catch {
    // An older MapLibre has no sky; the map is still tinted.
  }
}

/** Hill shading and extruded buildings under the scene. Either may be missing; the map works without them. */
function dress(map: MapLibreMap, dark: boolean) {
  const t = dark ? TINT.dark : TINT.light;
  try {
    const layers = map.getStyle().layers;
    const firstSymbol = layers.find((l) => l.type === "symbol")?.id;
    map.addSource("relief-dem", {
      type: "raster-dem",
      tiles: [DEM],
      tileSize: 256,
      encoding: "terrarium",
      maxzoom: 13,
      attribution: "Elevation: Mapzen, AWS Terrain Tiles",
    });
    map.addLayer(
      {
        id: "relief-hillshade",
        type: "hillshade",
        source: "relief-dem",
        paint: {
          "hillshade-exaggeration": 0.5,
          "hillshade-shadow-color": t.shadow,
          "hillshade-highlight-color": t.highlight,
          "hillshade-accent-color": t.accent,
        },
      },
      firstSymbol,
    );
    const building = layers.find(
      (l) => "source-layer" in l && l["source-layer"] === "building",
    );
    if (building && "source" in building)
      map.addLayer({
        id: "relief-buildings",
        type: "fill-extrusion",
        source: building.source as string,
        "source-layer": "building",
        minzoom: 14,
        paint: {
          "fill-extrusion-color": t.block,
          "fill-extrusion-height": ["coalesce", ["get", "render_height"], 8],
          "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0],
          "fill-extrusion-opacity": 0.6,
        },
      });
  } catch {
    // A style without these sources still shows the map.
  }
}
