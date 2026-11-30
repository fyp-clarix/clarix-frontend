"use client";

import { useMyWallet } from "../queries";
import { WalletView } from "./wallet-view";

/** /wallet: the signed-in account's own wallet. */
export function MyWalletView() {
  const wallet = useMyWallet();
  return (
    <main className="mx-auto grid w-full max-w-4xl flex-1 content-start px-5 pt-26 pb-16">
      <WalletView query={wallet} />
    </main>
  );
}

/** The account's own wallet as a section of the profile page. */
export function MyWalletPanel() {
  const wallet = useMyWallet();
  return <WalletView query={wallet} embedded />;
}
