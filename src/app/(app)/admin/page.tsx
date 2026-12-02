import { AdminDashboardView } from "@/features/admin/components/dashboard/admin-dashboard-view";
import { AdminGate } from "@/features/admin/components/admin-gate";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Dashboard · Admin · Clarix" };

export default function AdminDashboardPage() {
  return (
    <AdminGate>
      <AdminDashboardView />
    </AdminGate>
  );
}
