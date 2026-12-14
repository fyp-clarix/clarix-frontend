import type { PublicRequest } from "@/lib/api";

export type RequestGroup = { code: string; requests: PublicRequest[] };

const FUNDS = "MONETARY";

/**
 * Sorts an event's requests into tabs by what they mainly need. A request that takes money sits under Funds, which
 * always comes first; any other sits under its first item's category. Sections then follow by size, largest first.
 * A request appears once; its card still shows every category it needs. Keeps the order the list arrived in.
 */
export function groupByCategory(requests: PublicRequest[]): RequestGroup[] {
  const groups = new Map<string, PublicRequest[]>();
  for (const request of requests) {
    const takesMoney = request.items.some((item) => item.type === "FUNDS");
    const code = takesMoney
      ? FUNDS
      : (request.items[0]?.category.code ?? "OTHER");
    groups.set(code, [...(groups.get(code) ?? []), request]);
  }
  return [...groups.entries()]
    .map(([code, list]) => ({ code, requests: list }))
    .sort(
      (a, b) =>
        Number(b.code === FUNDS) - Number(a.code === FUNDS) ||
        b.requests.length - a.requests.length ||
        a.code.localeCompare(b.code),
    );
}
