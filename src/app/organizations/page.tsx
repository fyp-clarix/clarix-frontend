import { OrganizationList } from "@/features/organization/components/directory/organization-list";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Organizations · Clarix" };

export default function OrganizationsPage() {
  return (
    // OrganizationList reads ?page=, which is only known in the browser
    <Suspense>
      <OrganizationList />
    </Suspense>
  );
}
