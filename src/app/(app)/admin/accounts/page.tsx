import { AccountsView } from "@/features/admin/components/accounts/accounts-view";
import { AdminGate } from "@/features/admin/components/admin-gate";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Accounts · Admin · Clarix" };

export default function AdminAccountsPage() {
  return (
    // AccountsView reads ?q=&status=&page=, which is only known in the browser
    <AdminGate>
      <Suspense>
        <AccountsView />
      </Suspense>
    </AdminGate>
  );
}
