import { OrganizationReviewView } from "@/features/admin/components/organizations/organization-review-view";
import { ReviewGate } from "@/features/admin/components/organizations/review-gate";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Organizations · Admin · Clarix" };

export default function AdminOrganizationsPage() {
  return (
    // The view reads ?status=&page=, which is only known in the browser
    <Suspense>
      <ReviewGate>
        <OrganizationReviewView />
      </ReviewGate>
    </Suspense>
  );
}
