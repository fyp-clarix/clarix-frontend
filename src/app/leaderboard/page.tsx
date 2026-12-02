import { LeaderboardView } from "@/features/report/components/leaderboard/leaderboard-view";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Leaderboard · Clarix", description: "Organizations and people ranked by completed relief contributions." };

export default function LeaderboardPage() {
  return (
    // The view reads its filters from the URL, known only in the browser.
    <Suspense>
      <LeaderboardView />
    </Suspense>
  );
}
