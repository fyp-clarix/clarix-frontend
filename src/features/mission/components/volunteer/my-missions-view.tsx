"use client";

import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { MyVolunteerAssignment } from "@/lib/api";
import { useState } from "react";
import { useMyVolunteerAssignments } from "../../queries/volunteer";
import { ListState } from "../list-state";
import { OfferCard } from "./offer-card";

type Tab = "open" | "history";

// One page of 100 covers a simulation's offers; history takes one status per call.
const ALL = { pageSize: 100 } as const;

const byNewest = (a: MyVolunteerAssignment, b: MyVolunteerAssignment) =>
  b.offeredAt.localeCompare(a.offeredAt);

/** /volunteer: the signed-in member's offers to answer, the missions they joined, and what is finished. */
export function MyMissionsView() {
  const [tab, setTab] = useState<Tab>("open");
  const open = useMyVolunteerAssignments(ALL);
  const accepted = useMyVolunteerAssignments({ status: "ACCEPTED", ...ALL });
  const declined = useMyVolunteerAssignments({ status: "DECLINED", ...ALL });
  const released = useMyVolunteerAssignments({ status: "RELEASED", ...ALL });

  // Open: offers first, then accepted missions still running. History: finished, declined or released.
  const current = (open.data?.items ?? [])
    .filter(
      (o) =>
        o.status === "OFFERED" ||
        o.mission.status === "CREATED" ||
        o.mission.status === "IN_PROGRESS",
    )
    .sort(
      (a, b) =>
        Number(b.status === "OFFERED") - Number(a.status === "OFFERED") ||
        byNewest(a, b),
    );
  const history = [
    ...(accepted.data?.items.filter(
      (o) =>
        o.mission.status === "COMPLETED" || o.mission.status === "CANCELLED",
    ) ?? []),
    ...(declined.data?.items ?? []),
    ...(released.data?.items ?? []),
  ].sort(byNewest);
  const offers = current.filter((o) => o.status === "OFFERED").length;
  const historyQueries = [accepted, declined, released];

  return (
    <main className="mx-auto grid w-full max-w-4xl flex-1 content-start gap-6 px-5 pt-26 pb-16">
      <div>
        <h1 className="font-heading text-5xl leading-none font-extrabold text-foreground uppercase">
          My missions
        </h1>
        <p className="mt-3 max-w-prose text-sm text-muted-foreground">
          Offers from your organization, and the missions you&apos;ve joined.
        </p>
      </div>

      <Tabs value={tab} onValueChange={(value) => setTab(value as Tab)}>
        <TabsList variant="line">
          <TabsTrigger value="open">
            Open
            {offers > 0 && (
              <span className="ml-1.5 font-mono text-xs text-primary">
                {offers} new
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
        </TabsList>
      </Tabs>

      {tab === "open" ? (
        <ListState
          isLoading={open.isLoading}
          isError={open.isError}
          isEmpty={!current.length}
          what="your missions"
          empty="No offers right now. When a coordinator offers you a mission, it shows here."
          onRetry={() => open.refetch()}
        >
          <ul className="grid gap-3 sm:grid-cols-2">
            {current.map((offer) => (
              <OfferCard key={offer.id} offer={offer} />
            ))}
          </ul>
        </ListState>
      ) : (
        <ListState
          isLoading={historyQueries.some((q) => q.isLoading)}
          isError={historyQueries.some((q) => q.isError)}
          isEmpty={!history.length}
          what="your history"
          empty="Nothing finished yet."
          onRetry={() => Promise.all(historyQueries.map((q) => q.refetch()))}
        >
          <ul className="grid gap-3 sm:grid-cols-2">
            {history.map((offer) => (
              <OfferCard key={offer.id} offer={offer} />
            ))}
          </ul>
        </ListState>
      )}
    </main>
  );
}
