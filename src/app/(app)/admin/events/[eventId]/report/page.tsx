import { AdminGate } from "@/features/admin/components/admin-gate";
import { AdminEventReport } from "@/features/report/components/event-report-page";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Event report · Admin · Clarix" };

export default function AdminEventReportPage() {
  return (
    <Suspense>
      <AdminGate>
        <AdminEventReport />
      </AdminGate>
    </Suspense>
  );
}
