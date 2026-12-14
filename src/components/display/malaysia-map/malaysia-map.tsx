"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { cn } from "@/lib/utils";
import { MinusIcon, PlusIcon } from "lucide-react";
import type { Map as MapLibreMap, Marker } from "maplibre-gl";
import { useTheme } from "next-themes";
import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type ReactNode, type Ref } from "react";
import { applyMonsoonColors, canDrawMaps, MALAYSIA_BOUNDS, styleUrl } from "./map-style";
import styles from "./malaysia-map.module.css";

export type MapPin = {
  id: string;
  latitude: number;
  longitude: number;
  /** Shown under the pin once zoomed in. */
  label: string;
  /** The number on the pin; also sets its size. */
  count: number;
  /** Adds the breathing red ring. */
  attention: boolean;
  /** Fills the pin, e.g. with its event's colour; any CSS colour or gradient. Omitted: the neutral pin. */
  color?: string;
  /** A small number on the pin's corner, e.g. how many events share this place. Omitted or under 2: none. */
  badge?: number;
  ariaLabel: string;
};

/** A fixed place shown for context, such as one of the organization's stock sites: an icon, not a pin; not clickable. */
export type MapSite = { id: string; latitude: number; longitude: number; label: string };

/** A line drawn from one place to another, curved; `moving` sends a dot along it. Display only. */
export type MapRoute = {
  id: string;
  from: [number, number]; // [longitude, latitude]
  to: [number, number];
  color: string;
  moving: boolean;
};

export type MalaysiaMapHandle = {
  showAll: () => void;
  focusPin: (id: string) => void;
};

type MalaysiaMapProps = {
  pins: MapPin[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  renderTooltip: (pin: MapPin) => ReactNode;
  /**
   * Frames the pins and routes instead of the whole country, refitting as they load until the user moves the
   * map; choosing a pin with routes then frames that pin and the far ends of its routes.
   */
  fitToPins?: boolean;
  handleRef?: Ref<MalaysiaMapHandle>;
  /** Curved lines between places, drawn under the pins. */
  routes?: MapRoute[];
  /** Context places drawn as small site icons under the pins. */
  sites?: MapSite[];
  /** Makes the map a point picker: a click on the map itself (not on a pin) reports where. */
  onPick?: (point: { latitude: number; longitude: number }) => void;
  className?: string;
};

const ROUTE_STEPS = 48;

// A gentle arc between two points: a quadratic curve bowed to one side by a fifth of the distance.
function arc(from: [number, number], to: [number, number]): [number, number][] {
  const [x1, y1] = from;
  const [x2, y2] = to;
  const mx = (x1 + x2) / 2 - (y2 - y1) * 0.2;
  const my = (y1 + y2) / 2 + (x2 - x1) * 0.2;
  return Array.from({ length: ROUTE_STEPS + 1 }, (_, i) => {
    const t = i / ROUTE_STEPS;
    const u = 1 - t;
    return [u * u * x1 + 2 * u * t * mx + t * t * x2, u * u * y1 + 2 * u * t * my + t * t * y2];
  });
}

// A point part-way along a polyline, between its vertices, so a dot glides every frame instead of stepping.
function along(points: [number, number][], t: number): [number, number] {
  const x = Math.min(Math.max(t, 0), 1) * (points.length - 1);
  const i = Math.max(0, Math.min(Math.floor(x), points.length - 2));
  const f = x - i;
  const [a, b] = [points[i], points[i + 1]];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
}

const NAMES_FROM_ZOOM = 6.6;
const STREET_ZOOM = 16;
// Close enough to read the area around a set of places, never down to single streets.
// Room at the sides for place names, and at the bottom for a legend over the map.
const PADDING = { top: 50, right: 90, bottom: 90, left: 90 };
const FRAME = { padding: PADDING, maxZoom: 12 };
const same = (a: [number, number], b: [number, number]) => Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(a[1] - b[1]) < 1e-6;
// Lucide's warehouse, drawn into each site marker (markers are built outside React).
const SITE_ICON =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 21V10a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1v11"/><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 1.132-1.803l7.95-3.974a2 2 0 0 1 1.837 0l7.948 3.974A2 2 0 0 1 22 8z"/><path d="M6 13h12"/><path d="M6 17h12"/></svg>';
const pinSize = (count: number) => Math.round(Math.min(44, 26 + count * 1.8));

/** An interactive street map of Malaysia with numbered pins. Knows nothing about what the pins count. Browser only. */
export function MalaysiaMap({ pins, selectedId, onSelect, renderTooltip, fitToPins, handleRef, routes, sites, onPick, className }: MalaysiaMapProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const libRef = useRef<typeof import("maplibre-gl") | null>(null);
  const movedRef = useRef(false);
  // Whether the map's style has loaded, so the map is drawn and can glide. Not "load": that waits for every first tile
  // and can come very late or never; nor `map.loaded()`, which is false whenever tiles are still coming.
  const firstLoadRef = useRef(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [tip, setTip] = useState<{ pin: MapPin; el: HTMLElement } | null>(null);

  const { resolvedTheme } = useTheme();
  const dark = resolvedTheme !== "light";

  // The map's event handlers outlive any one render, so they read the latest props from here.
  const fitToPinsRef = useRef(fitToPins);
  const latest = useRef({ pins, selectedId, onSelect, dark, routes, onPick });
  useEffect(() => {
    latest.current = { pins, selectedId, onSelect, dark, routes, onPick };
  });

  // The pins and both ends of each route, centred on them. Sites with no route only give context, so they don't
  // widen or shift the frame. Null when there's nothing to frame.
  function overview() {
    const lib = libRef.current;
    const { pins, routes } = latest.current;
    const points: [number, number][] = [...pins.map((p) => [p.longitude, p.latitude] as [number, number]), ...(routes ?? []).flatMap((r) => [r.from, r.to])];
    if (!lib || points.length === 0) return null;
    const bounds = new lib.LngLatBounds();
    points.forEach((point) => bounds.extend(point));
    return bounds;
  }

  // A pin with routes: frame it and where its routes start. Without routes: its streets.
  function focus(pin: MapPin) {
    const map = mapRef.current;
    const lib = libRef.current;
    if (!map || !lib) return;
    movedRef.current = true;
    const at: [number, number] = [pin.longitude, pin.latitude];
    const ends = (latest.current.routes ?? []).flatMap((r) => (same(r.to, at) ? [r.from] : same(r.from, at) ? [r.to] : []));
    if (ends.length === 0) {
      map.flyTo({ center: at, zoom: STREET_ZOOM, duration: 900 });
      return;
    }
    const bounds = new lib.LngLatBounds(at, at);
    ends.forEach((end) => bounds.extend(end));
    map.fitBounds(bounds, { padding: PADDING, maxZoom: 14, duration: 900 });
  }

  useEffect(() => {
    let cancelled = false;
    let map: MapLibreMap | undefined;
    let observer: ResizeObserver | undefined;

    import("maplibre-gl").then((lib) => {
      if (cancelled || !hostRef.current) return;
      if (!canDrawMaps()) {
        setFailed(true);
        return;
      }
      libRef.current = lib;
      const created = new lib.Map({
        container: hostRef.current,
        style: styleUrl(latest.current.dark),
        bounds: MALAYSIA_BOUNDS,
        fitBoundsOptions: { padding: 30 },
        minZoom: 3.5,
        maxZoom: 19,
        dragRotate: false,
        pitchWithRotate: false,
        cooperativeGestures: true, // page scrolling keeps working: Ctrl/Cmd + scroll, or two fingers, moves the map
        attributionControl: { compact: false },
      });
      created.touchZoomRotate.disableRotation();
      created.on("click", (event) => latest.current.onPick?.({ latitude: event.lngLat.lat, longitude: event.lngLat.lng }));
      created.once("style.load", () => {
        firstLoadRef.current = true;
      });
      created.on("style.load", () => applyMonsoonColors(created, latest.current.dark));
      const syncNames = () => stageRef.current?.classList.toggle(styles.showNames, created.getZoom() >= NAMES_FROM_ZOOM);
      created.on("zoom", syncNames);
      syncNames();
      created.on("movestart", (event) => {
        setTip(null);
        if (event.originalEvent) movedRef.current = true;
      });
      // Pages that are hidden and shown again change the container's size without a window resize.
      observer = new ResizeObserver(() => {
        created.resize();
        // Until the user has moved it, keep the whole country in frame as the container changes.
        // A framed map waits for its first load, then glides in (see the fit below).
        // Nor cut short a glide in progress: the layout often settles just as it starts.
        if (movedRef.current || created.isMoving() || (fitToPinsRef.current && !firstLoadRef.current)) return;
        const framed = fitToPinsRef.current && overview();
        created.fitBounds(framed || MALAYSIA_BOUNDS, framed ? { ...FRAME, duration: 0 } : { padding: 30, duration: 0 });
      });
      observer.observe(hostRef.current);
      map = created;
      mapRef.current = created;
      setReady(true);
    });

    return () => {
      cancelled = true;
      observer?.disconnect();
      map?.remove();
      mapRef.current = null;
      setReady(false);
    };
  }, []);

  // Routes: dashed arcs, and a dot running along each moving one. Re-added after a style change wipes the layers.
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !routes?.length) return;
    const lines = routes.map((route) => ({ route, points: arc(route.from, route.to) }));
    const lineData = {
      type: "FeatureCollection" as const,
      features: lines.map(({ route, points }) => ({ type: "Feature" as const, properties: { color: route.color }, geometry: { type: "LineString" as const, coordinates: points } })),
    };
    const dotData = (t: number) => ({
      type: "FeatureCollection" as const,
      features: lines
        .filter(({ route }) => route.moving)
        .map(({ route, points }) => ({ type: "Feature" as const, properties: { color: route.color }, geometry: { type: "Point" as const, coordinates: along(points, t) } })),
    });
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;

    const add = () => {
      if (!map.getSource("routes")) {
        map.addSource("routes", { type: "geojson", data: lineData });
        map.addLayer({ id: "routes", type: "line", source: "routes", layout: { "line-cap": "round" }, paint: { "line-color": ["get", "color"], "line-width": 2.5, "line-dasharray": [2, 1.5], "line-opacity": 0.85 } });
      } else (map.getSource("routes") as import("maplibre-gl").GeoJSONSource).setData(lineData);
      if (!map.getSource("route-dots")) {
        map.addSource("route-dots", { type: "geojson", data: dotData(still ? 0.6 : 0) });
        map.addLayer({ id: "route-dots", type: "circle", source: "route-dots", paint: { "circle-radius": 6, "circle-color": ["get", "color"], "circle-stroke-color": "#fbfaf6", "circle-stroke-width": 2 } });
      }
    };
    const run = (start: number) => (now: number) => {
      // A frame's timestamp can come slightly before `start`, which would make t negative.
      const t = (Math.max(0, now - start) % 3000) / 3000;
      (map.getSource("route-dots") as import("maplibre-gl").GeoJSONSource | undefined)?.setData(dotData(t));
      frame = requestAnimationFrame(run(start));
    };
    // Add as soon as the style itself is ready. Not `isStyleLoaded()`: that is also false while tiles are loading (say,
    // mid-zoom), and nothing would retry. Adding throws only while the style is still loading; then retry when idle.
    const tryAdd = () => {
      try {
        add();
      } catch {
        map.once("idle", tryAdd);
      }
    };
    tryAdd();
    map.on("style.load", tryAdd);
    if (!still) frame = requestAnimationFrame(run(performance.now()));

    return () => {
      cancelAnimationFrame(frame);
      map.off("style.load", tryAdd);
      map.off("idle", tryAdd);
      // Leaving the page removes the map first (its effect cleans up earlier); its layers went with it.
      if (mapRef.current !== map) return;
      for (const id of ["route-dots", "routes"]) {
        if (map.getLayer(id)) map.removeLayer(id);
        if (map.getSource(id)) map.removeSource(id);
      }
    };
  }, [routes, ready]);

  // Switch tiles when the theme changes; style.load then reapplies the colours.
  const appliedDark = useRef(dark);
  useEffect(() => {
    if (!ready || appliedDark.current === dark) return;
    appliedDark.current = dark;
    mapRef.current?.setStyle(styleUrl(dark));
  }, [dark, ready]);

  // Sites: a small icon each, under the pins, named on hover and once zoomed in like the pins.
  useEffect(() => {
    const map = mapRef.current;
    const lib = libRef.current;
    if (!ready || !map || !lib || !sites?.length) return;
    const markers = sites.map((site) => {
      const el = document.createElement("div");
      el.className = styles.site;
      el.innerHTML = SITE_ICON;
      el.title = site.label;
      const name = document.createElement("span");
      name.className = styles.name;
      name.textContent = site.label;
      el.appendChild(name);
      const marker = new lib.Marker({ element: el }).setLngLat([site.longitude, site.latitude]).addTo(map);
      el.setAttribute("role", "img");
      el.setAttribute("aria-label", site.label);
      return marker;
    });
    return () => markers.forEach((marker) => marker.remove());
  }, [sites, ready]);

  useEffect(() => {
    const map = mapRef.current;
    const lib = libRef.current;
    if (!ready || !map || !lib) return;

    const markers: Marker[] = pins.map((pin) => {
      const size = `${pinSize(pin.count)}px`;
      const el = document.createElement("button");
      el.type = "button";
      el.className = cn(styles.pin, pin.attention && styles.attention);
      el.style.width = size;
      el.style.height = size;
      if (pin.color) {
        el.style.setProperty("--pin", pin.color);
        el.dataset.colored = "";
      }
      el.setAttribute("aria-pressed", String(pin.id === selectedId));
      el.textContent = String(pin.count);
      const name = document.createElement("span");
      name.className = styles.name;
      name.textContent = pin.label;
      el.appendChild(name);
      if (pin.badge && pin.badge > 1) {
        const badge = document.createElement("span");
        badge.className = styles.badge;
        badge.textContent = String(pin.badge);
        badge.setAttribute("aria-hidden", "true");
        el.appendChild(badge);
      }
      el.addEventListener("click", (event) => {
        event.stopPropagation();
        if (pin.id === latest.current.selectedId) {
          latest.current.onSelect(null);
          return;
        }
        latest.current.onSelect(pin.id);
        // Picking a pin takes you to its streets; picking it again only clears the selection.
        focus(pin);
      });
      const show = () => setTip({ pin, el });
      const hide = () => setTip(null);
      el.addEventListener("mouseenter", show);
      el.addEventListener("focus", show);
      el.addEventListener("mouseleave", hide);
      el.addEventListener("blur", hide);
      const marker = new lib.Marker({ element: el }).setLngLat([pin.longitude, pin.latitude]).addTo(map);
      el.setAttribute("aria-label", pin.ariaLabel); // the Marker constructor overwrites it with a generic label
      return marker;
    });

    return () => {
      markers.forEach((marker) => marker.remove());
      setTip(null);
    };
  }, [pins, selectedId, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !fitToPins || movedRef.current) return;
    const bounds = overview();
    if (!bounds) return;
    const fit = () => {
      map.resize();
      map.fitBounds(bounds, { ...FRAME, duration: 900 });
    };
    // Glide from where the map is, even when the data was cached and arrived first (coming from another page): then
    // wait for the first load, so the move is seen rather than done before the map is drawn.
    if (firstLoadRef.current) fit();
    else map.once("style.load", fit);
    return () => {
      map.off("style.load", fit);
    };
  }, [fitToPins, pins, routes, ready]);

  useImperativeHandle(handleRef, () => ({
    showAll() {
      setTip(null);
      movedRef.current = false;
      // A map framed on its places goes back to that frame; otherwise to the whole country.
      const framed = fitToPins && overview();
      mapRef.current?.fitBounds(framed || MALAYSIA_BOUNDS, framed ? { ...FRAME, duration: 550 } : { padding: 30, duration: 550 });
    },
    focusPin(id) {
      const pin = latest.current.pins.find((p) => p.id === id);
      if (pin) focus(pin);
    },
  }));

  // Keep the tooltip above its pin and inside the map; it flips below when there's no room.
  useLayoutEffect(() => {
    const box = tipRef.current;
    const stage = stageRef.current;
    if (!tip || !box || !stage) return;
    const s = stage.getBoundingClientRect();
    const r = tip.el.getBoundingClientRect();
    const left = r.left - s.left + r.width / 2 - box.offsetWidth / 2;
    const above = r.top - s.top - box.offsetHeight - 12;
    box.style.left = `${Math.max(6, Math.min(s.width - box.offsetWidth - 6, left))}px`;
    box.style.top = `${above < 4 ? r.bottom - s.top + 12 : above}px`;
  }, [tip]);

  const zoomButton = "grid size-8 place-items-center text-foreground transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring";

  return (
    <div ref={stageRef} className={cn(styles.stage, "relative overflow-hidden bg-muted", className)}>
      {failed ? (
        <div className="absolute inset-0 grid place-items-center p-5 text-center text-sm text-muted-foreground">This browser can&apos;t draw the map.</div>
      ) : (
        <>
          <div ref={hostRef} className={cn("size-full", onPick && "[&_.maplibregl-canvas]:cursor-crosshair!")} />
          <div className="absolute top-2.5 right-2.5 z-10 grid divide-y divide-border overflow-hidden rounded-sm border border-border bg-card">
            <button type="button" className={zoomButton} aria-label="Zoom in" onClick={() => mapRef.current?.zoomIn()}>
              <PlusIcon className="size-4" aria-hidden="true" />
            </button>
            <button type="button" className={zoomButton} aria-label="Zoom out" onClick={() => mapRef.current?.zoomOut()}>
              <MinusIcon className="size-4" aria-hidden="true" />
            </button>
          </div>
          {tip && (
            <div ref={tipRef} className="pointer-events-none absolute z-20 w-max max-w-58 rounded-sm border border-border bg-background px-2.5 py-2 text-[12.5px] leading-snug">
              {renderTooltip(tip.pin)}
            </div>
          )}
        </>
      )}
    </div>
  );
}
