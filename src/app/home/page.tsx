import { HomeView } from "@/features/home/components/home-view";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Home · Clarix" };

export default function HomePage() {
  return (
    // The transparency section reads ?ledger=, which is only known in the browser
    <Suspense>
      <HomeView />
    </Suspense>
  );
}
