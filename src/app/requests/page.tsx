import { MyRequestsView } from "@/features/request/components/manage/my-requests-view";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "My requests · Clarix" };

export default function MyRequestsPage() {
  return <MyRequestsView />;
}
