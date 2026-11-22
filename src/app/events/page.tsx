import { PublicEventsView } from "@/features/request/components/public/public-events-view";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Events · Clarix" };

export default function EventsPage() {
  return (
    // PublicEventsView reads ?page=, which is only known in the browser
    <Suspense>
      <PublicEventsView />
    </Suspense>
  );
}
