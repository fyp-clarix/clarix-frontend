// Things at the same place share one pin: the home map's events at one stadium, or several missions to one shelter.

/** Groups items by their place's id, keeping the order each place first appears in. */
export function groupByPlace<T, P>(items: T[], placeOf: (item: T) => P & { id: string }): { id: string; place: P; items: T[] }[] {
  const groups = new Map<string, { id: string; place: P; items: T[] }>();
  for (const item of items) {
    const place = placeOf(item);
    const group = groups.get(place.id) ?? { id: place.id, place, items: [] };
    group.items.push(item);
    groups.set(place.id, group);
  }
  return [...groups.values()];
}

/** One colour fills the pin; several split it into equal slices. Repeated colours count once. */
export function splitColor(colors: (string | undefined)[]): string | undefined {
  const shades = [...new Set(colors.filter((c): c is string => !!c))];
  if (shades.length < 2) return shades[0];
  return `conic-gradient(${shades.map((c, i) => `${c} ${(i / shades.length) * 100}% ${((i + 1) / shades.length) * 100}%`).join(", ")})`;
}
