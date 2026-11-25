import { MissionView } from "@/features/mission/components/missions/mission-view";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Mission · Clarix" };

export default function MissionPage() {
  return (
    <Suspense>
      <MissionView />
    </Suspense>
  );
}
