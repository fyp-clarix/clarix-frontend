import type { ProviderOrder, WalletTransferStatus } from "@/lib/api";

type Status = { label: string; dot: string };

/** Our own status for a Transak order, in words a donor or recipient follows. Transak's raw status isn't shown. */
export function orderStatus(order: ProviderOrder): Status {
  if (order.status === "CONFIRMED") return { label: "Completed", dot: "bg-chart-2" };
  if (order.status === "FAILED") return { label: "Failed", dot: "bg-destructive" };
  if (order.status === "CANCELLED") return { label: "Cancelled", dot: "bg-muted-foreground" };
  if (order.purpose === "ON_RAMP") return { label: "Waiting for payment", dot: "bg-primary" };
  if (order.depositReady) return { label: "Ready to send TRNSK", dot: "bg-primary" };
  return order.depositTxHash ? { label: "Waiting for payout", dot: "bg-primary" } : { label: "Waiting for bank details", dot: "bg-primary" };
}

export const TRANSFER_STATUS: Record<WalletTransferStatus, Status> = {
  PENDING: { label: "Confirming", dot: "bg-primary" },
  CONFIRMED: { label: "Confirmed", dot: "bg-chart-2" },
  FAILED: { label: "Failed", dot: "bg-destructive" },
};

/** The Transak window: one named popup, reused for each new order. */
export const TRANSAK_WINDOW = { name: "transak", features: "popup,width=480,height=720" } as const;

/** Said on every fiat step (docs/payments.md): Transak staging moves no real money. */
export const SIMULATION_NOTE = "Transak staging: a simulated payment with no real money.";
