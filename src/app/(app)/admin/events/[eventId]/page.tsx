import { AdminGate } from "@/features/admin/components/admin-gate";
import { AdminEventView } from "@/features/admin/components/events/admin-event-view";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Event · Admin · Clarix" };

export default function AdminEventPage() {
  return (
    // AdminEventView reads eventId, which is only known at request time
    <Suspense>
      <AdminGate>
        <AdminEventView />
      </AdminGate>
    </Suspense>
  );
}
