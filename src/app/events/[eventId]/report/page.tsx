import { PublicEventReportView } from "@/features/report/components/public-event-report-view";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Transparency report · Clarix" };

export default function PublicEventReportPage() {
  return (
    <Suspense>
      <PublicEventReportView />
    </Suspense>
  );
}
