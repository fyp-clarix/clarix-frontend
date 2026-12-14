// Simplified outlines of Peninsular Malaysia and Malaysian Borneo as [longitude, latitude] pairs.
// Accurate enough for dot maps; not for anything geographic.

export type LonLat = [number, number];

export const PEN: LonLat[] = [
  [100.13, 6.7],
  [100.38, 6.55],
  [100.85, 6.25],
  [101.1, 6.25],
  [101.3, 5.8],
  [101.65, 5.85],
  [101.95, 5.95],
  [102.1, 6.2],
  [102.25, 6.2],
  [102.6, 5.8],
  [103.13, 5.33],
  [103.45, 4.8],
  [103.4, 4.2],
  [103.33, 3.8],
  [103.45, 3.3],
  [103.45, 2.7],
  [103.84, 2.43],
  [104.1, 2.0],
  [104.27, 1.55],
  [104.1, 1.37],
  [103.75, 1.45],
  [103.5, 1.27],
  [103.3, 1.55],
  [102.93, 1.85],
  [102.57, 2.05],
  [102.25, 2.2],
  [101.8, 2.52],
  [101.3, 3.0],
  [101.1, 3.5],
  [100.95, 3.75],
  [100.7, 4.1],
  [100.6, 4.25],
  [100.4, 4.8],
  [100.35, 5.3],
  [100.35, 5.6],
  [100.3, 6.1],
  [100.15, 6.4],
];

export const BOR: LonLat[] = [
  [109.65, 2.08],
  [110.1, 1.75],
  [110.6, 1.65],
  [111.1, 1.75],
  [111.4, 2.4],
  [111.8, 2.85],
  [112.1, 2.95],
  [113.05, 3.2],
  [113.7, 3.95],
  [114.0, 4.45],
  [114.5, 4.1],
  [115.0, 4.3],
  [115.05, 4.85],
  [115.4, 4.95],
  [115.6, 5.4],
  [116.07, 5.98],
  [116.6, 6.6],
  [116.85, 7.0],
  [117.2, 6.9],
  [117.7, 6.4],
  [118.1, 5.85],
  [118.6, 5.75],
  [119.25, 5.4],
  [119.27, 5.05],
  [118.6, 4.95],
  [118.6, 4.45],
  [117.9, 4.25],
  [117.6, 4.17],
  [116.5, 4.35],
  [115.9, 4.35],
  [115.6, 3.9],
  [115.5, 3.0],
  [114.9, 2.3],
  [114.6, 1.45],
  [113.7, 1.2],
  [113.0, 1.4],
  [112.4, 1.55],
  [111.9, 1.0],
  [111.2, 1.05],
  [110.6, 0.9],
  [110.1, 1.3],
  [109.8, 1.7],
];

export function inPoly(x: number, y: number, p: LonLat[]): boolean {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, yi] = p[i];
    const [xj, yj] = p[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi)
      c = !c;
  }
  return c;
}

/** Calls fn for every grid point (step in degrees) inside the polygon, optionally limited to box [x0, x1, y0, y1]. */
export function samplePoly(
  poly: LonLat[],
  step: number,
  fn: (lon: number, lat: number) => void,
  box?: [number, number, number, number],
) {
  const xs = poly.map((p) => p[0]);
  const ys = poly.map((p) => p[1]);
  const x0 = Math.max(Math.min(...xs), box ? box[0] : -999);
  const x1 = Math.min(Math.max(...xs), box ? box[1] : 999);
  const y0 = Math.max(Math.min(...ys), box ? box[2] : -999);
  const y1 = Math.min(Math.max(...ys), box ? box[3] : 999);
  for (let lo = x0; lo <= x1; lo += step) {
    for (let la = y0; la <= y1; la += step)
      if (inPoly(lo, la, poly)) fn(lo, la);
  }
}
