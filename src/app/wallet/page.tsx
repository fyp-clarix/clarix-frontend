import { redirect } from "next/navigation";

// The wallet lives on the profile page now (2026-12-01).
export default function WalletPage() {
  redirect("/profile#wallet");
}
