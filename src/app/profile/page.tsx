import { ProfileView } from "@/features/auth/components/profile-view";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Profile · Clarix" };

export default function ProfilePage() {
  return <ProfileView />;
}
