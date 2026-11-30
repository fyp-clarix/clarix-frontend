import { AppealView } from "@/features/request/components/appeal/appeal-view";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Appeal · Clarix" };

export default function AppealPage() {
  return (
    <Suspense>
      <AppealView />
    </Suspense>
  );
}
