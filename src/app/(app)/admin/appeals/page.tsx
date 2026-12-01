import { AdminAppealsView } from "@/features/agent/components/admin/admin-appeals-view";
import { AdminGate } from "@/features/admin/components/admin-gate";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Appeals · Admin · Clarix" };

export default function AdminAppealsPage() {
  return (
    <AdminGate>
      <AdminAppealsView />
    </AdminGate>
  );
}
