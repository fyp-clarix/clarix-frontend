import { ApplyView } from "@/features/organization/components/apply/apply-view";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Register an organization · Clarix" };

export default function ApplyPage() {
  return (
    // ApplyView reads the session and the development preview switches in the browser
    <Suspense>
      <ApplyView />
    </Suspense>
  );
}
