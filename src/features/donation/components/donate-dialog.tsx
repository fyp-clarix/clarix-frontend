"use client";

import { EntityAvatar } from "@/components/display/entity-avatar";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ApiError, applyFieldErrors, errorMessage, type Donation, type PublicRequest, type PublicRequestItem } from "@/lib/api";
import { shortHex, txUrl } from "@/lib/etherscan";
import { formatAmount, isPositive, TOKEN_SYMBOL } from "@/lib/token-amount";
import { cn } from "@/lib/utils";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckIcon, CircleXIcon, ExternalLinkIcon, HourglassIcon, Loader2Icon, WalletIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { donateSchema, type DonateValues } from "../form-schemas";
import { exceeds, maxDonation } from "../lib/donate";
import { useDonate, useDonorWallet } from "../queries";

const labelClass = "font-mono text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase";

type DonateDialogProps = {
  open: boolean;
  request: PublicRequest;
  item: PublicRequestItem;
  onClose: () => void;
};

/**
 * Donate tokens (shown as USDC) from the signed-in account's wallet straight to the item's recipient wallet. The request waits for the
 * Sepolia receipt, so the dialog shows waiting, then confirmed, still pending or failed.
 */
export function DonateDialog({ open, request, item, onClose }: DonateDialogProps) {
  const wallet = useDonorWallet(open);
  const donate = useDonate(request.id, item.id);
  const [result, setResult] = useState<Donation | null>(null);
  const form = useForm<DonateValues>({ resolver: zodResolver(donateSchema), defaultValues: { amount: "" } });
  const { reset, setError, setValue, control } = form;

  useEffect(() => {
    if (open) reset({ amount: "" });
  }, [open, reset]);

  const waiting = donate.isPending;
  const balance = wallet.data?.balances.trnsk;
  const stillNeeded = item.progress.availableQuantity;
  const max = balance ? maxDonation(balance, stillNeeded) : null;
  const org = request.requester.organization;

  function close() {
    if (waiting) return;
    setResult(null);
    onClose();
  }

  async function submit(values: DonateValues) {
    const amount = values.amount.trim();
    if (max && exceeds(amount, max)) {
      setError("amount", { message: `At most ${formatAmount(max)} ${TOKEN_SYMBOL}.` });
      return;
    }
    try {
      setResult(await donate.mutateAsync({ amount }));
    } catch (error) {
      if (error instanceof ApiError && [403, 409, 503].includes(error.status)) setError("root", { message: errorMessage(error, "Couldn't donate.") });
      else if (applyFieldErrors(error, setError, ["amount"]).length) setError("root", { message: errorMessage(error, "Couldn't donate. Try again.") });
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && close()}>
      <DialogContent className="rounded-sm sm:max-w-md" showCloseButton={false}>
        <DialogHeader>
          <DialogTitle className="font-heading text-2xl leading-tight font-extrabold uppercase">Donate</DialogTitle>
          <DialogDescription>Straight from your wallet to {org ? "the organization's" : "the member's"} wallet, on Sepolia.</DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-3 rounded-sm bg-muted px-3 py-2.5 text-sm">
          {org ? <EntityAvatar url={org.logoUrl} id={org.id} name={org.name} size={30} kind="organization" /> : null}
          <div className="min-w-0">
            <p className="font-medium text-foreground">{item.description}</p>
            <p className="text-xs text-muted-foreground">
              To {org ? org.name : "a member"} · <span className="font-mono text-foreground tabular-nums">{formatAmount(stillNeeded)}</span> {TOKEN_SYMBOL} still needed
            </p>
          </div>
        </div>

        {result ? (
          <Outcome donation={result} />
        ) : waiting ? (
          <div className="grid justify-items-center gap-2 py-4 text-center" role="status">
            <Loader2Icon className="size-8 text-primary motion-safe:animate-spin" aria-hidden="true" />
            <p className="font-semibold text-foreground">Waiting for Sepolia confirmation…</p>
            <p className="text-sm text-muted-foreground">This usually takes under a minute.</p>
          </div>
        ) : wallet.isLoading ? (
          <Loader2Icon className="mx-auto size-6 text-muted-foreground motion-safe:animate-spin" aria-label="Loading your balance" />
        ) : wallet.isError || !balance ? (
          <p className="text-sm text-destructive" role="alert">
            {errorMessage(wallet.error, "Couldn't load your wallet.")}
          </p>
        ) : !isPositive(balance) ? (
          <p className="flex gap-2 rounded-sm border-l-2 border-primary bg-primary/5 px-3 py-2.5 text-sm text-muted-foreground">
            <WalletIcon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
            <span>
              Your wallet has no {TOKEN_SYMBOL}.{" "}
              <Link href="/profile#wallet" className="text-foreground underline underline-offset-4">
                Add funds in your wallet
              </Link>
              , then come back.
            </span>
          </p>
        ) : (
          <form id="donate-form" noValidate onSubmit={form.handleSubmit(submit)} className="grid gap-3">
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-sm">
              <dt className="text-muted-foreground">Your balance</dt>
              <dd className="text-right font-mono tabular-nums">{formatAmount(balance)} {TOKEN_SYMBOL}</dd>
            </dl>
            <Controller
              control={control}
              name="amount"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="donate-amount" className={labelClass}>
                    Amount ({TOKEN_SYMBOL})
                  </FieldLabel>
                  <div className="flex items-stretch overflow-hidden rounded-sm border border-input focus-within:ring-2 focus-within:ring-ring/50">
                    <Input {...field} id="donate-amount" inputMode="decimal" autoComplete="off" placeholder={max ? `Up to ${formatAmount(max)}` : ""} aria-invalid={fieldState.invalid} className="h-10 rounded-none border-0 font-mono tabular-nums shadow-none focus-visible:ring-0" />
                    {max && (
                      <button type="button" onClick={() => setValue("amount", max, { shouldValidate: true })} className="border-l border-border bg-secondary px-3 font-mono text-xs whitespace-nowrap hover:text-foreground">
                        Max {formatAmount(max)}
                      </button>
                    )}
                  </div>
                  {!fieldState.invalid && max && <FieldDescription>Up to the smaller of your balance and what&apos;s still needed.</FieldDescription>}
                  <FieldError errors={[fieldState.error]} />
                </Field>
              )}
            />
            <p className="text-xs text-muted-foreground">The request shows the amount, time and transaction, never your name.</p>
            {form.formState.errors.root?.message && (
              <p className="text-sm text-destructive" role="alert">
                {form.formState.errors.root.message}
              </p>
            )}
          </form>
        )}

        <DialogFooter className="rounded-b-sm">
          {result ? (
            <Button type="button" className="rounded-sm" onClick={close}>
              Done
            </Button>
          ) : (
            <>
              <Button type="button" variant="outline" className="rounded-sm" disabled={waiting} onClick={close}>
                Cancel
              </Button>
              {balance && isPositive(balance) && (
                <Button type="submit" form="donate-form" className="rounded-sm" disabled={waiting} aria-busy={waiting}>
                  {waiting && <Loader2Icon className="motion-safe:animate-spin" aria-hidden="true" />}
                  Donate
                </Button>
              )}
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** What happened: received (with the transaction), still confirming, or failed with no tokens moved. */
function Outcome({ donation }: { donation: Donation }) {
  const look = {
    CONFIRMED: { icon: CheckIcon, tone: "bg-chart-2/15 text-chart-2", title: `${formatAmount(donation.tokenAmount)} ${TOKEN_SYMBOL} received in the recipient's wallet`, note: null },
    PENDING: { icon: HourglassIcon, tone: "bg-primary/15 text-primary", title: "Still confirming", note: "Sepolia is slow right now. It will update in your wallet's transactions." },
    FAILED: { icon: CircleXIcon, tone: "bg-destructive/15 text-destructive", title: "The transfer failed", note: "No tokens left your wallet. Try again in a moment." },
  }[donation.status];
  const Icon = look.icon;
  return (
    <div className="grid justify-items-center gap-2 py-2 text-center" role="status">
      <span className={cn("grid size-11 place-items-center rounded-full [&_svg]:size-5", look.tone)} aria-hidden="true">
        <Icon />
      </span>
      <p className="font-semibold text-foreground">{look.title}</p>
      {look.note && <p className="text-sm text-muted-foreground">{look.note}</p>}
      {donation.chainTxHash && donation.status !== "FAILED" && (
        <a href={txUrl(donation.chainTxHash)} target="_blank" rel="noreferrer" className={cn(buttonVariants({ variant: "outline", size: "sm" }), "rounded-sm font-mono")}>
          {shortHex(donation.chainTxHash)}
          <ExternalLinkIcon aria-hidden="true" />
        </a>
      )}
    </div>
  );
}
