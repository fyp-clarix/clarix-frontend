import { MyMissionsView } from "@/features/mission/components/volunteer/my-missions-view";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "My missions · Clarix" };

export default function MyMissionsPage() {
  return <MyMissionsView />;
}
