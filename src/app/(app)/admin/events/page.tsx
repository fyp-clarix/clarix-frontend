import { AdminGate } from "@/features/admin/components/admin-gate";
import { EventsView } from "@/features/admin/components/events/events-view";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Events · Admin · Clarix" };

export default function AdminEventsPage() {
  return (
    <AdminGate>
      <EventsView />
    </AdminGate>
  );
}
