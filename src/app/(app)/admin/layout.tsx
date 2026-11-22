import { AdminShell } from "@/features/admin/components/admin-shell";
import { Suspense } from "react";

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    // The rail reads the pathname, which /admin/events/[eventId] only knows at request time
    <Suspense>
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}
