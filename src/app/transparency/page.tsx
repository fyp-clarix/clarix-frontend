import { TransparencyView } from "@/features/transparency/components/transparency-view";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Transparency · Clarix", description: "Every donation, cash-out and aid movement, with records anyone can check on the blockchain." };

export default function TransparencyPage() {
  // Reads the current time when it renders, so it renders on each visit rather than at build time.
  return (
    <Suspense>
      <TransparencyView />
    </Suspense>
  );
}
