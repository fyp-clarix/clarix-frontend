import { NotificationsView } from "@/features/notification/components/notifications-view";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Notifications · Clarix" };

export default function NotificationsPage() {
  // Reads the current time when it renders, so it renders on each visit rather than at build time.
  return (
    <Suspense>
      <NotificationsView />
    </Suspense>
  );
}
