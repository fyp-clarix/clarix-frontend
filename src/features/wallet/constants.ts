import type { ProviderOrder, WalletTransferStatus } from "@/lib/api";

type Status = { label: string; dot: string };

/** A completed Transak order's label: the wallet lists only completed top-ups and paid-out withdrawals (2026-11-30). */
export const orderStatus = (order: ProviderOrder): Status => ({
  label: order.purpose === "OFF_RAMP" ? "Paid out" : "Completed",
  dot: "bg-chart-2",
});

export const TRANSFER_STATUS: Record<WalletTransferStatus, Status> = {
  PENDING: { label: "Confirming", dot: "bg-primary" },
  CONFIRMED: { label: "Confirmed", dot: "bg-chart-2" },
  FAILED: { label: "Failed", dot: "bg-destructive" },
};

/** The payment window (Transak's widget, never named on screen): one named popup, reused for each new order. */
export const TRANSAK_WINDOW = {
  name: "transak",
  features: "popup,width=480,height=720",
} as const;

/** How often a followed order is read again, besides its live push; two checks with the window closed end the wait. */
export const ORDER_CHECK_MS = 15_000;

/** The toast that follows a top-up or a withdrawal from start until Transak settles it. */
export const ORDER_TOAST = {
  ON_RAMP: {
    waiting: "Waiting for your payment…",
    done: (amount: string) => `Top-up successful: ${amount}`,
    failed: "Top-up failed.",
    cancelled: "Top-up cancelled.",
    abandoned: "Top-up not completed. If you paid, it will appear shortly.",
  },
  OFF_RAMP: {
    waiting: "Waiting for the payout…",
    done: (amount: string) => `Withdrawal paid out: ${amount}`,
    failed: "Withdrawal failed.",
    cancelled: "Withdrawal cancelled.",
    abandoned: "Withdrawal not completed.",
  },
} as const;

/** The provider asks for KYC once; said in the Add funds and Withdraw dialogs (2026-11-30). The interface never names the provider. */
export const KYC_NOTE =
  "First time only: you'll be asked to verify your identity. You won't be asked again after that.";
