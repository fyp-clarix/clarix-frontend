import { RequestManageView } from "@/features/request/components/manage/request-manage-view";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Request · Clarix" };

export default function RequestPage() {
  return (
    <Suspense>
      <RequestManageView />
    </Suspense>
  );
}
