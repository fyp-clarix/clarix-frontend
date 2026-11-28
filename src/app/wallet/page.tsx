import { MyWalletView } from "@/features/wallet/components/my-wallet-view";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Wallet · Clarix" };

export default function WalletPage() {
  return <MyWalletView />;
}
