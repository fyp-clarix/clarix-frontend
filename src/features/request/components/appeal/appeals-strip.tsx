"use client";

import { Skeleton } from "@/components/ui/skeleton";
import { ArrowRightIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { usePublicAppeals } from "../../queries";
import { AppealCard } from "./appeal-card";

/** Home: the open appeals that need the most, and the way to all of them. Hidden while there are none. */
export function AppealsStrip({ titleClassName }: { titleClassName: string }) {
  const appeals = usePublicAppeals({
    status: "OPEN",
    sort: "MOST_NEEDED",
    pageSize: 4,
  });
  const [now] = useState(() => Date.now());
  const items = appeals.data?.items ?? [];
  if (!appeals.isLoading && items.length === 0) return null;

  return (
    <section aria-labelledby="home-appeals" className="grid gap-4">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <div>
          <h2 id="home-appeals" className={titleClassName}>
            Appeals
          </h2>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Direct fundraising outside any event, straight to the people and
            organizations asking.
          </p>
        </div>
        <Link
          href="/appeals"
          className="inline-flex items-center gap-1 text-sm text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
        >
          See all appeals{" "}
          <ArrowRightIcon className="size-3.5" aria-hidden="true" />
        </Link>
      </div>
      {appeals.isLoading ? (
        <div
          className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
          aria-busy="true"
        >
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-32 rounded-sm" />
          ))}
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((appeal) => (
            <li key={appeal.id} className="grid min-w-0 grid-cols-1">
              <AppealCard appeal={appeal} now={now} compact />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
