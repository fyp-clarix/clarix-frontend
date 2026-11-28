"use client";

import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { errorMessage, type ProviderOrder, type Wallet } from "@/lib/api";
import { isPositive } from "@/lib/token-amount";
import { cn } from "@/lib/utils";
import type { UseQueryResult } from "@tanstack/react-query";
import { ExternalLinkIcon, LandmarkIcon, PlusIcon, XIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useTransakPopup } from "../hooks/use-transak-popup";
import { useSendDeposit, useStartOffRamp, useStartOnRamp } from "../queries";
import { AddressChip } from "./address-chip";
import { BalanceCard } from "./balance-card";
import { AddFundsDialog } from "./dialogs/add-funds-dialog";
import { SendDepositDialog } from "./dialogs/send-deposit-dialog";
import { WithdrawDialog } from "./dialogs/withdraw-dialog";
import { TransactionList } from "./transactions/transaction-list";

type WalletViewProps = {
  query: UseQueryResult<Wallet>;
  /** The organization whose wallet this is; omitted for the account's own. Organizations have no Add funds. */
  orgId?: string;
  /** Shown instead of the wallet when the query fails (for example the backend's 403). */
  errorTitle?: string;
};

/** A wallet: its address, its TRNSK balance with Add funds and Withdraw, and one list of its transactions. */
export function WalletView({ query, orgId, errorTitle = "Couldn't load the wallet" }: WalletViewProps) {
  const popup = useTransakPopup();
  const onRamp = useStartOnRamp();
  const offRamp = useStartOffRamp(orgId);
  const deposit = useSendDeposit(orgId);
  const [dialog, setDialog] = useState<"add" | "withdraw" | null>(null);
  const [sending, setSending] = useState<ProviderOrder | null>(null);
  const personal = !orgId;

  async function send(order: ProviderOrder) {
    try {
      await deposit.mutateAsync(order.id);
      toast.success("Sent. Transak pays out once it sees the TRNSK.");
    } catch (error) {
      toast.error(errorMessage(error, "Couldn't send the TRNSK. Try again."));
    } finally {
      setSending(null);
    }
  }

  if (query.isLoading) {
    return (
      <div className="grid gap-5" aria-busy="true">
        <Skeleton className="h-12 w-60" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }
  if (query.isError || !query.data) {
    return (
      <div className="grid max-w-md gap-3 pt-6">
        <h1 className="font-heading text-4xl leading-none font-extrabold text-foreground uppercase">{errorTitle}</h1>
        <p className="text-sm text-muted-foreground">{errorMessage(query.error, "Something went wrong.")}</p>
        <Button variant="outline" size="sm" className="justify-self-start rounded-sm" onClick={() => query.refetch()}>
          Retry
        </Button>
      </div>
    );
  }

  const wallet = query.data;
  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-heading text-5xl leading-none font-extrabold text-foreground uppercase">Wallet</h1>
        <AddressChip address={wallet.address} />
      </div>

      {popup.blocked && (
        <div className="flex flex-wrap items-center gap-3 rounded-sm border border-primary/45 bg-primary/5 px-4 py-3 text-sm" role="status">
          <span className="min-w-0 flex-1">Your browser blocked the Transak window. Open it from here; the link works once and expires in a few minutes.</span>
          <a href={popup.blocked.url} target="_blank" rel="noopener noreferrer" onClick={popup.dismiss} className={cn(buttonVariants({ size: "sm" }), "rounded-sm")}>
            <ExternalLinkIcon aria-hidden="true" />
            Open Transak
          </a>
          <button type="button" onClick={popup.dismiss} aria-label="Dismiss" className="grid size-7 place-items-center rounded-full text-muted-foreground hover:bg-secondary">
            <XIcon className="size-4" aria-hidden="true" />
          </button>
        </div>
      )}

      <BalanceCard
        trnsk={wallet.balances.trnsk}
        actions={
          <>
            {personal && (
              <Button className="h-10 rounded-sm px-4" onClick={() => setDialog("add")}>
                <PlusIcon aria-hidden="true" />
                Add funds
              </Button>
            )}
            <Button variant={personal ? "outline" : "default"} className="h-10 rounded-sm px-4" disabled={!isPositive(wallet.balances.trnsk)} onClick={() => setDialog("withdraw")}>
              <LandmarkIcon aria-hidden="true" />
              Withdraw
            </Button>
          </>
        }
      />

      <TransactionList wallet={wallet} canAddFunds={personal} onSendDeposit={setSending} />

      {personal && (
        <AddFundsDialog
          open={dialog === "add"}
          onClose={() => setDialog(null)}
          onPrepare={popup.prepare}
          onAbort={popup.abort}
          onStart={async (fiatAmount) => {
            await popup.start(() => onRamp.mutateAsync({ fiatAmount }));
          }}
        />
      )}
      <WithdrawDialog
        open={dialog === "withdraw"}
        balance={wallet.balances.trnsk}
        whose={personal ? "your" : "the organization's"}
        onClose={() => setDialog(null)}
        onPrepare={popup.prepare}
        onAbort={popup.abort}
        onStart={async (tokenAmount) => {
          await popup.start(() => offRamp.mutateAsync({ tokenAmount }));
        }}
      />
      <SendDepositDialog order={sending} pending={deposit.isPending} onClose={() => setSending(null)} onConfirm={send} />
    </div>
  );
}
