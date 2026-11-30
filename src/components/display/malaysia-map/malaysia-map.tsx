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
  /** Fills the pin, e.g. with its event's colour; any CSS colour. Omitted: the neutral pin. */
  color?: string;
  ariaLabel: string;
};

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
  /** Frames the pins once when the map opens, instead of showing the whole country. */
  fitToPins?: boolean;
  handleRef?: Ref<MalaysiaMapHandle>;
  /** Curved lines between places, drawn under the pins. */
  routes?: MapRoute[];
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

const NAMES_FROM_ZOOM = 6.6;
const STREET_ZOOM = 16;
const pinSize = (count: number) => Math.round(Math.min(44, 26 + count * 1.8));

/** An interactive street map of Malaysia with numbered pins. Knows nothing about what the pins count. Browser only. */
export function MalaysiaMap({ pins, selectedId, onSelect, renderTooltip, fitToPins, handleRef, routes, className }: MalaysiaMapProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const libRef = useRef<typeof import("maplibre-gl") | null>(null);
  const fittedRef = useRef(false);
  const movedRef = useRef(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [tip, setTip] = useState<{ pin: MapPin; el: HTMLElement } | null>(null);

  const { resolvedTheme } = useTheme();
  const dark = resolvedTheme !== "light";

  // The map's event handlers outlive any one render, so they read the latest props from here.
  const fitToPinsRef = useRef(fitToPins);
  const latest = useRef({ pins, selectedId, onSelect, dark });
  useEffect(() => {
    latest.current = { pins, selectedId, onSelect, dark };
  });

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
        if (!movedRef.current && !fitToPinsRef.current) created.fitBounds(MALAYSIA_BOUNDS, { padding: 30, duration: 0 });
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
      fittedRef.current = false;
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
        .map(({ route, points }) => ({ type: "Feature" as const, properties: { color: route.color }, geometry: { type: "Point" as const, coordinates: points[Math.round(t * ROUTE_STEPS)] } })),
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
      const t = ((now - start) % 3000) / 3000;
      (map.getSource("route-dots") as import("maplibre-gl").GeoJSONSource | undefined)?.setData(dotData(t));
      frame = requestAnimationFrame(run(start));
    };
    const onStyle = () => add();
    if (map.isStyleLoaded()) add();
    map.on("style.load", onStyle);
    if (!still) frame = requestAnimationFrame(run(performance.now()));

    return () => {
      cancelAnimationFrame(frame);
      map.off("style.load", onStyle);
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
      el.addEventListener("click", (event) => {
        event.stopPropagation();
        if (pin.id === latest.current.selectedId) {
          latest.current.onSelect(null);
          return;
        }
        latest.current.onSelect(pin.id);
        // Picking a pin takes you to its streets; picking it again only clears the selection.
        movedRef.current = true;
        map.flyTo({ center: [pin.longitude, pin.latitude], zoom: STREET_ZOOM, duration: 900 });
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
    const lib = libRef.current;
    if (!ready || !map || !lib || !fitToPins || fittedRef.current || pins.length === 0) return;
    fittedRef.current = true;
    const bounds = new lib.LngLatBounds();
    pins.forEach((pin) => bounds.extend([pin.longitude, pin.latitude]));
    const fit = () => {
      map.resize();
      map.fitBounds(bounds, { padding: 60, maxZoom: 8, duration: 0 });
    };
    if (map.loaded()) fit();
    else map.once("load", fit);
  }, [fitToPins, pins, ready]);

  useImperativeHandle(handleRef, () => ({
    showAll() {
      setTip(null);
      movedRef.current = false;
      mapRef.current?.fitBounds(MALAYSIA_BOUNDS, { padding: 30, duration: 550 });
    },
    focusPin(id) {
      const pin = latest.current.pins.find((p) => p.id === id);
      movedRef.current = true;
      if (pin) mapRef.current?.flyTo({ center: [pin.longitude, pin.latitude], zoom: STREET_ZOOM, duration: 900 });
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
          <div ref={hostRef} className="size-full" />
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
