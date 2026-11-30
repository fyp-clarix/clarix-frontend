import { OrganizationProfileView } from "@/features/report/components/organization-profile-view";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Organization · Clarix" };

export default function OrganizationProfilePage() {
  return (
    <Suspense>
      <OrganizationProfileView />
    </Suspense>
  );
}
