import { AdminGate } from "@/features/admin/components/admin-gate";
import { AdminAgentView } from "@/features/agent/components/agent/admin-agent-view";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Agent · Admin · Clarix" };

export default function AdminAgentPage() {
  return (
    <AdminGate>
      <AdminAgentView />
    </AdminGate>
  );
}
