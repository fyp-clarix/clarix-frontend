"use client";

import { EntityAvatar } from "@/components/display/entity-avatar";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  ApiError,
  applyFieldErrors,
  errorMessage,
  type Donation,
  type PublicRequest,
  type PublicRequestItem,
} from "@/lib/api";
import { shortHex, txUrl } from "@/lib/etherscan";
import { formatAmount, isPositive, TOKEN_SYMBOL } from "@/lib/token-amount";
import { cn } from "@/lib/utils";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  CheckIcon,
  CircleXIcon,
  ExternalLinkIcon,
  HourglassIcon,
  Loader2Icon,
  WalletIcon,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/api";
import { Controller, useForm } from "react-hook-form";
import { donateSchema, type DonateValues } from "../form-schemas";
import { exceeds, maxDonation } from "../lib/donate";
import {
  useDonate,
  useDonationSince,
  useDonationStatus,
  useDonorWallet,
} from "../queries";

// Read only in the submit handler, never while rendering.
const clock = () => Date.now();

const labelClass =
  "font-mono text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase";

type DonateDialogProps = {
  open: boolean;
  request: PublicRequest;
  item: PublicRequestItem;
  onClose: () => void;
};

/**
 * Donate tokens (shown as USDC) from the signed-in account's wallet straight to the item's recipient wallet. A PENDING
 * answer is not an end (2026-12-03): the dialog keeps confirming, reading the donation every few seconds until it is
 * CONFIRMED (received, with its transaction) or FAILED (nothing moved). A network error or 5xx on the donate call is
 * treated as still confirming, since the transfer may already be sent: the dialog looks for the new donation and
 * follows it once it appears.
 */
export function DonateDialog({
  open,
  request,
  item,
  onClose,
}: DonateDialogProps) {
  const wallet = useDonorWallet(open);
  const donate = useDonate(request.id, item.id);
  const [result, setResult] = useState<Donation | null>(null);
  // Set when the donate call itself was lost in transit: the time it was sent, to find the donation it may have made.
  const [lostAt, setLostAt] = useState<number | null>(null);
  const client = useQueryClient();
  const followed = useDonationStatus(
    result && result.status === "PENDING" ? result.id : null,
  );
  const found = useDonationSince(item.id, lostAt);
  const lostDonation = found.data ?? null;
  // What the dialog shows: the freshest read of the donation, once there is one.
  const current = followed.data ?? lostDonation ?? result;
  const confirming =
    (!!current && current.status === "PENDING") ||
    (lostAt !== null && !lostDonation);
  const form = useForm<DonateValues>({
    resolver: zodResolver(donateSchema),
    defaultValues: { amount: "" },
  });
  const { reset, setError, setValue, control } = form;

  useEffect(() => {
    if (open) reset({ amount: "" });
  }, [open, reset]);

  const waiting = donate.isPending;

  // Once settled, the wallet, the donor's donations and every request view are read again.
  const settledStatus =
    current && current.status !== "PENDING" ? current.status : null;
  useEffect(() => {
    if (!settledStatus) return;
    for (const queryKey of [
      queryKeys.wallet.mine(),
      queryKeys.donation.all,
      queryKeys.request.all,
    ])
      void client.invalidateQueries({ queryKey });
  }, [settledStatus, client]);
  const balance = wallet.data?.balances.trnsk;
  const stillNeeded = item.progress.availableQuantity;
  const max = balance ? maxDonation(balance, stillNeeded) : null;
  const org = request.requester.organization;

  function close() {
    if (waiting) return;
    setResult(null);
    setLostAt(null);
    onClose();
  }

  async function submit(values: DonateValues) {
    const amount = values.amount.trim();
    if (max && exceeds(amount, max)) {
      setError("amount", {
        message: `At most ${formatAmount(max)} ${TOKEN_SYMBOL}.`,
      });
      return;
    }
    const sentAt = clock();
    try {
      setResult(await donate.mutateAsync({ amount }));
    } catch (error) {
      // No answer, or the server broke mid-way: the transfer may already be on its way, so never say it failed.
      if (!(error instanceof ApiError) || error.status >= 500) {
        if (!(error instanceof ApiError && error.status === 503)) {
          setLostAt(sentAt);
          return;
        }
      }
      if (error instanceof ApiError && [403, 409, 503].includes(error.status))
        setError("root", { message: errorMessage(error, "Couldn't donate.") });
      else if (applyFieldErrors(error, setError, ["amount"]).length)
        setError("root", {
          message: errorMessage(error, "Couldn't donate. Try again."),
        });
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && close()}>
      <DialogContent className="rounded-sm sm:max-w-md" showCloseButton={false}>
        <DialogHeader>
          <DialogTitle className="font-heading text-2xl leading-tight font-extrabold uppercase">
            Donate
          </DialogTitle>
          <DialogDescription>
            Straight from your wallet to{" "}
            {org ? "the organization's" : "the member's"} wallet, on Sepolia.
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-3 rounded-sm bg-muted px-3 py-2.5 text-sm">
          {org ? (
            <EntityAvatar
              url={org.logoUrl}
              id={org.id}
              name={org.name}
              size={30}
              kind="organization"
            />
          ) : null}
          <div className="min-w-0">
            <p className="font-medium text-foreground">{item.description}</p>
            <p className="text-xs text-muted-foreground">
              To {org ? org.name : "a member"} ·{" "}
              <span className="font-mono text-foreground tabular-nums">
                {formatAmount(stillNeeded)}
              </span>{" "}
              {TOKEN_SYMBOL} still needed
            </p>
          </div>
        </div>

        {confirming ? (
          <div
            className="grid justify-items-center gap-2 py-4 text-center"
            role="status"
          >
            <Loader2Icon
              className="size-8 text-primary motion-safe:animate-spin"
              aria-hidden="true"
            />
            <p className="font-semibold text-foreground">
              Confirming on the blockchain…
            </p>
            <p className="text-sm text-muted-foreground">
              {lostAt !== null && !lostDonation
                ? "We lost the connection while sending, so your donation may already be on its way. This updates as soon as it shows up."
                : "Sepolia is taking a little longer. You can close this; your wallet's transactions update when it's done."}
            </p>
            {current?.chainTxHash && (
              <a
                href={txUrl(current.chainTxHash)}
                target="_blank"
                rel="noreferrer"
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "rounded-sm font-mono",
                )}
              >
                {shortHex(current.chainTxHash)}
                <ExternalLinkIcon aria-hidden="true" />
              </a>
            )}
          </div>
        ) : current ? (
          <Outcome donation={current} />
        ) : waiting ? (
          <div
            className="grid justify-items-center gap-2 py-4 text-center"
            role="status"
          >
            <Loader2Icon
              className="size-8 text-primary motion-safe:animate-spin"
              aria-hidden="true"
            />
            <p className="font-semibold text-foreground">
              Waiting for Sepolia confirmation…
            </p>
            <p className="text-sm text-muted-foreground">
              This usually takes under a minute.
            </p>
          </div>
        ) : wallet.isLoading ? (
          <Loader2Icon
            className="mx-auto size-6 text-muted-foreground motion-safe:animate-spin"
            aria-label="Loading your balance"
          />
        ) : wallet.isError || !balance ? (
          <p className="text-sm text-destructive" role="alert">
            {errorMessage(wallet.error, "Couldn't load your wallet.")}
          </p>
        ) : !isPositive(balance) ? (
          <p className="flex gap-2 rounded-sm border-l-2 border-primary bg-primary/5 px-3 py-2.5 text-sm text-muted-foreground">
            <WalletIcon
              className="mt-0.5 size-4 shrink-0 text-primary"
              aria-hidden="true"
            />
            <span>
              Your wallet has no {TOKEN_SYMBOL}.{" "}
              <Link
                href="/profile#wallet"
                className="text-foreground underline underline-offset-4"
              >
                Add funds in your wallet
              </Link>
              , then come back.
            </span>
          </p>
        ) : (
          <form
            id="donate-form"
            noValidate
            onSubmit={form.handleSubmit(submit)}
            className="grid gap-3"
          >
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-sm">
              <dt className="text-muted-foreground">Your balance</dt>
              <dd className="text-right font-mono tabular-nums">
                {formatAmount(balance)} {TOKEN_SYMBOL}
              </dd>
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
                    <Input
                      {...field}
                      id="donate-amount"
                      inputMode="decimal"
                      autoComplete="off"
                      placeholder={max ? `Up to ${formatAmount(max)}` : ""}
                      aria-invalid={fieldState.invalid}
                      className="h-10 rounded-none border-0 font-mono tabular-nums shadow-none focus-visible:ring-0"
                    />
                    {max && (
                      <button
                        type="button"
                        onClick={() =>
                          setValue("amount", max, { shouldValidate: true })
                        }
                        className="border-l border-border bg-secondary px-3 font-mono text-xs whitespace-nowrap hover:text-foreground"
                      >
                        Max {formatAmount(max)}
                      </button>
                    )}
                  </div>
                  <FieldError errors={[fieldState.error]} />
                </Field>
              )}
            />
            {form.formState.errors.root?.message && (
              <p className="text-sm text-destructive" role="alert">
                {form.formState.errors.root.message}
              </p>
            )}
          </form>
        )}

        <DialogFooter className="rounded-b-sm">
          {confirming ? (
            <Button
              type="button"
              variant="outline"
              className="rounded-sm"
              onClick={close}
            >
              Close
            </Button>
          ) : current ? (
            <Button type="button" className="rounded-sm" onClick={close}>
              Done
            </Button>
          ) : (
            <>
              <Button
                type="button"
                variant="outline"
                className="rounded-sm"
                disabled={waiting}
                onClick={close}
              >
                Cancel
              </Button>
              {balance && isPositive(balance) && (
                <Button
                  type="submit"
                  form="donate-form"
                  className="rounded-sm"
                  disabled={waiting}
                  aria-busy={waiting}
                >
                  {waiting && (
                    <Loader2Icon
                      className="motion-safe:animate-spin"
                      aria-hidden="true"
                    />
                  )}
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

/** How it ended: received (with the transaction) or failed with no tokens moved. PENDING is shown as confirming above. */
function Outcome({ donation }: { donation: Donation }) {
  const look = {
    CONFIRMED: {
      icon: CheckIcon,
      tone: "bg-chart-2/15 text-chart-2",
      title: `${formatAmount(donation.tokenAmount)} ${TOKEN_SYMBOL} received in the recipient's wallet`,
      note: null,
    },
    PENDING: {
      icon: HourglassIcon,
      tone: "bg-primary/15 text-primary",
      title: "Confirming on the blockchain",
      note: "It will update in your wallet's transactions.",
    },
    FAILED: {
      icon: CircleXIcon,
      tone: "bg-destructive/15 text-destructive",
      title: "The transfer failed",
      note: "No tokens left your wallet. Try again in a moment.",
    },
  }[donation.status];
  const Icon = look.icon;
  return (
    <div
      className="grid justify-items-center gap-2 py-2 text-center"
      role="status"
    >
      <span
        className={cn(
          "grid size-11 place-items-center rounded-full [&_svg]:size-5",
          look.tone,
        )}
        aria-hidden="true"
      >
        <Icon />
      </span>
      <p className="font-semibold text-foreground">{look.title}</p>
      {look.note && (
        <p className="text-sm text-muted-foreground">{look.note}</p>
      )}
      {donation.chainTxHash && donation.status !== "FAILED" && (
        <a
          href={txUrl(donation.chainTxHash)}
          target="_blank"
          rel="noreferrer"
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            "rounded-sm font-mono",
          )}
        >
          {shortHex(donation.chainTxHash)}
          <ExternalLinkIcon aria-hidden="true" />
        </a>
      )}
    </div>
  );
}
