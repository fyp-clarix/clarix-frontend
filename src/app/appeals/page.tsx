import { AppealsView } from "@/features/request/components/appeal/appeals-view";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Appeals · Clarix" };

export default function AppealsPage() {
  return (
    // AppealsView reads the clock for "3 days" labels, which is only known at request time
    <Suspense>
      <AppealsView />
    </Suspense>
  );
}
