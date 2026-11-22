import { PublicEventView } from "@/features/request/components/public/public-event-view";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Event · Clarix" };

export default function PublicEventPage() {
  return (
    // PublicEventView reads eventId, which is only known at request time
    <Suspense>
      <PublicEventView />
    </Suspense>
  );
}
