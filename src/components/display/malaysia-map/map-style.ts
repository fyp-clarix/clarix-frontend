import type { LngLatBoundsLike, Map as MapLibreMap } from "maplibre-gl";

export const MALAYSIA_BOUNDS: LngLatBoundsLike = [
  [99.3, 0.6],
  [119.6, 7.6],
];

export const styleUrl = (dark: boolean) => `https://tiles.openfreemap.org/styles/${dark ? "dark" : "positron"}`;

// OpenFreeMap's dark style paints land and sea almost the same black, which hides the country at low zoom.
// MapLibre draws to a canvas and can't read CSS variables, so these literals mirror Monsoon Slate in globals.css.
const DARK_OVERRIDES: Record<string, [property: Parameters<MapLibreMap["setPaintProperty"]>[1], color: string]> = {
  background: ["background-color", "#20272e"],
  water: ["fill-color", "#101417"],
  landuse_residential: ["fill-color", "#242c33"],
  landcover_wood: ["fill-color", "#27312d"],
  landuse_park: ["fill-color", "#27312d"],
  building: ["fill-color", "#2e3740"],
};

export function applyMonsoonColors(map: MapLibreMap, dark: boolean) {
  if (!dark) return;
  for (const [layer, [property, color]] of Object.entries(DARK_OVERRIDES)) {
    if (map.getLayer(layer)) map.setPaintProperty(layer, property, color);
  }
}

export function canDrawMaps() {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") ?? canvas.getContext("webgl"));
  } catch {
    return false;
  }
}
