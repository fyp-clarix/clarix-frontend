import { NewRequestView } from "@/features/request/components/form/new-request-view";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Start an appeal · Clarix" };

export default function NewAppealPage() {
  return (
    <Suspense>
      <NewRequestView appeal />
    </Suspense>
  );
}
