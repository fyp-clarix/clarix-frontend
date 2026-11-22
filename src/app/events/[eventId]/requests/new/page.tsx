import { NewRequestView } from "@/features/request/components/form/new-request-view";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Request help · Clarix" };

export default function NewRequestPage() {
  return (
    <Suspense>
      <NewRequestView />
    </Suspense>
  );
}
