"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

// The public transparency ledger: every donation (S6) and selected aid-movement audit event (S7), as recorded on
// Ethereum Sepolia. Only the privacy-safe public projection: organizations and places by name, a member only as a
// short wallet address. No beneficiary, requester or personal data.

export type LedgerKind = "DONATION" | "ALLOCATION_APPROVED" | "DISTRIBUTION_DISPATCHED" | "CONTRIBUTOR_COMPLETION_RECORDED" | "MISSION_COMPLETED";

export type LedgerParty =
  | { kind: "MEMBER"; address: string }
  | { kind: "ORGANIZATION"; id: string; name: string }
  | { kind: "PLACE"; id: string; name: string; area: string | null };

export type LedgerEntry = {
  id: string;
  kind: LedgerKind;
  occurredAt: string;
  /** PENDING until the chain confirms it. */
  status: "PENDING" | "CONFIRMED";
  txHash: string | null;
  event: { id: string; title: string };
  /** TRNSK, as an exact decimal string; donations only. */
  amount: string | null;
  /** What moved, e.g. "Food parcels ×40"; aid movements only. */
  item: string | null;
  from: LedgerParty;
  /** The lead organization an organization's stock went through, if any. */
  via: LedgerParty | null;
  to: LedgerParty;
};

export type LedgerSummary = {
  /** TRNSK donated on each of the last seven days, oldest first. */
  donatedByDay: number[];
  /** Aid movements recorded on each of the last seven days, oldest first. */
  aidByDay: number[];
  confirmed: number;
  pending: number;
};

export type Ledger = {
  entries: LedgerEntry[];
  summary: LedgerSummary | null;
  /** Synthetic entries for a development preview; never shown in production. */
  isSample: boolean;
};

export const isMoney = (entry: LedgerEntry) => entry.kind === "DONATION";

/**
 * The live ledger.
 * TODO(backend): S6 Donations and S7 Audit. GET /public/ledger?type=&limit=, GET /public/ledger/summary and an SSE
 * stream GET /public/ledger/stream (or polling every 10 s), built on TokenTransfer/Donation and AuditSubmission.
 * Until then this returns nothing and the section shows its empty state. In development, ?ledger=sample on /home
 * previews the section with synthetic entries.
 */
export function useLedger(): Ledger {
  const params = useSearchParams();
  const sample = process.env.NODE_ENV !== "production" && params.get("ledger") === "sample";
  const [entries, setEntries] = useState<LedgerEntry[]>(() => (sample ? sampleEntries(16) : []));
  const [added, setAdded] = useState(0);

  // The sample's stand-in for the stream: a new entry every 5–8 s, confirmed a few seconds later.
  useEffect(() => {
    if (!sample) return;
    let timer = 0;
    const timers: number[] = [];
    const next = () => {
      timer = window.setTimeout(() => {
        const entry = { ...sampleEntry(0), status: "PENDING" as const };
        setEntries((list) => [entry, ...list].slice(0, 60));
        setAdded((n) => n + 1);
        timers.push(window.setTimeout(() => setEntries((list) => list.map((e) => (e.id === entry.id ? { ...e, status: "CONFIRMED" } : e))), 4000 + Math.random() * 3000));
        next();
      }, 5000 + Math.random() * 3000);
    };
    next();
    return () => {
      window.clearTimeout(timer);
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [sample]);

  if (!sample) return { entries: [], summary: null, isSample: false };
  // The sample's earlier days are fixed; today grows with each streamed entry.
  const today = entries.slice(0, added);
  return {
    entries,
    isSample: true,
    summary: {
      donatedByDay: [2100, 2650, 1980, 3120, 2870, 2400, 3300 + today.filter(isMoney).reduce((a, e) => a + Number(e.amount), 0)],
      aidByDay: [38, 52, 41, 47, 55, 36, 43 + today.filter((e) => !isMoney(e)).length],
      confirmed: 296 + entries.filter((e) => e.status === "CONFIRMED").length,
      pending: entries.filter((e) => e.status === "PENDING").length,
    },
  };
}

// ── Development sample: synthetic organizations and transactions at the seeded public places ──

const EVENTS = [
  { id: "sample-kel", title: "Kelantan Monsoon Floods", lead: { id: "sample-pt", name: "Pantai Timur Relief Network" }, places: ["sample-p1", "sample-p2"] },
  { id: "sample-pah", title: "Kuantan River Overflow", lead: { id: "sample-pc", name: "Pahang Community Aid" }, places: ["sample-p3"] },
  { id: "sample-kl", title: "Klang Valley Flash Floods", lead: { id: "sample-kv", name: "Klang Valley Relief Desk" }, places: ["sample-p4"] },
];
const PLACES: Record<string, { name: string; area: string }> = {
  "sample-p1": { name: "Sultan Muhammad IV Stadium", area: "Kota Bharu" },
  "sample-p2": { name: "Sultan Mizan Zainal Abidin Stadium", area: "Kuala Nerus" },
  "sample-p3": { name: "Darul Makmur Stadium", area: "Kuantan" },
  "sample-p4": { name: "Bukit Jalil National Stadium", area: "Bukit Jalil" },
};
const SUPPORTERS = [
  { id: "sample-fb", name: "Community Food Bank", to: ["sample-kel", "sample-pah"] },
  { id: "sample-lg", name: "Relief Logistics Collective", to: ["sample-pah", "sample-kl"] },
  { id: "sample-mc", name: "Community Clinic Volunteers", to: ["sample-kel", "sample-kl"] },
];
const ITEMS = ["Food parcels ×40", "Bottled water 1.5 L ×120", "Hygiene kits ×60", "Tarpaulins ×25", "Clean-up crew, 1 day", "Medical visit", "Transport run"];

const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];
const hex = (n: number) => Array.from({ length: n }, () => "0123456789abcdef"[Math.floor(Math.random() * 16)]).join("");

function sampleEntry(minutesAgo: number): LedgerEntry {
  const event = pick(EVENTS);
  const placeId = pick(event.places);
  const place: LedgerParty = { kind: "PLACE", id: placeId, ...PLACES[placeId] };
  const lead: LedgerParty = { kind: "ORGANIZATION", ...event.lead };
  const base = {
    id: hex(16),
    occurredAt: new Date(Date.now() - minutesAgo * 60_000).toISOString(),
    status: "CONFIRMED" as const,
    txHash: `0x${hex(64)}`,
    event: { id: event.id, title: event.title },
  };
  const roll = Math.random();
  if (roll < 0.4) {
    const toPlace = roll < 0.08;
    return { ...base, kind: "DONATION", amount: String(pick([20, 25, 50, 50, 80, 100, 150, 200])), item: null, from: { kind: "MEMBER", address: `0x${hex(40)}` }, via: null, to: toPlace ? place : lead };
  }
  const supporters = SUPPORTERS.filter((s) => s.to.includes(event.id));
  if (roll < 0.65 && supporters.length) {
    const s = pick(supporters);
    return { ...base, kind: pick(["DISTRIBUTION_DISPATCHED", "CONTRIBUTOR_COMPLETION_RECORDED"] as const), amount: null, item: pick(ITEMS), from: { kind: "ORGANIZATION", id: s.id, name: s.name }, via: lead, to: place };
  }
  return { ...base, kind: pick(["ALLOCATION_APPROVED", "MISSION_COMPLETED"] as const), amount: null, item: pick(ITEMS), from: lead, via: null, to: place };
}

function sampleEntries(count: number): LedgerEntry[] {
  return Array.from({ length: count }, (_, i) => sampleEntry(2 + i * 7 + Math.floor(Math.random() * 5)));
}
