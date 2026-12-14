// Reverse geocoding with OpenStreetMap's Nominatim (2026-12-14): a placed map point becomes a street address and a
// town, to prefill a site's fields. Only public places (warehouses, halls) are looked up, never homes. Nominatim's
// usage policy allows about one request a second and asks for attribution; one lookup per map click stays well inside.

export const GEOCODE_ATTRIBUTION = "Addresses © OpenStreetMap contributors";

type NominatimAddress = Partial<
  Record<"house_number" | "road" | "neighbourhood" | "suburb" | "quarter" | "village" | "town" | "city" | "municipality" | "district" | "county" | "state_district" | "state" | "postcode", string>
>;

export type FoundAddress = { address: string; area: string | null };

/** The street address and town at a point, or null when nothing is found there. Throws on a network failure. */
export async function reverseGeocode(latitude: number, longitude: number, signal?: AbortSignal): Promise<FoundAddress | null> {
  const url = new URL("https://nominatim.openstreetmap.org/reverse");
  url.search = new URLSearchParams({ format: "jsonv2", lat: String(latitude), lon: String(longitude), zoom: "18", addressdetails: "1", "accept-language": "en" }).toString();
  const response = await fetch(url, { signal, headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error(`Address lookup failed (${response.status})`);
  const body = (await response.json()) as { address?: NominatimAddress; error?: string };
  if (!body.address) return null;
  return toAddress(body.address);
}

// Malaysian order: "12 Jalan Masjid, Seri Teruntum, 25503 Kuantan, Pahang". The place's own name is left out: the
// user names the site.
function toAddress(a: NominatimAddress): FoundAddress | null {
  const town = a.city ?? a.town ?? a.village ?? a.municipality ?? null;
  const street = [a.house_number, a.road].filter(Boolean).join(" ");
  const locality = a.suburb ?? a.neighbourhood ?? a.quarter;
  // Out of town, the district stands in for the town so the address still says roughly where.
  const place = town ?? a.district ?? a.county ?? a.state_district;
  const parts = [street, locality, [a.postcode, place].filter(Boolean).join(" "), a.state].filter((part): part is string => !!part);
  const unique = parts.filter((part, i) => parts.indexOf(part) === i);
  if (!unique.length) return null;
  const area = place ?? null;
  return { address: unique.join(", ").slice(0, 500), area: area ? area.slice(0, 100) : null };
}
