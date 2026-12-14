import { queryKeys, type ProviderOrder } from "@/lib/api";
import { formatAmount, TOKEN_SYMBOL } from "@/lib/token-amount";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { ORDER_CHECK_MS, ORDER_TOAST } from "../constants";
import { useProviderOrder } from "../queries";

export type FollowedOrder = {
  orderId: string;
  purpose: ProviderOrder["purpose"];
  window: Window | null;
};

const SETTLED_TOAST_MS = 8_000;

/**
 * Keeps a loading toast up while Transak handles a new top-up or withdrawal, and ends it when the order settles: paid,
 * failed or cancelled. The wallet lists only completed orders, so this toast is what explains the wait (and a balance
 * that drops before a withdrawal's row appears). If Transak's window is closed and Transak still hasn't reported the
 * order after two checks, the toast ends as not completed.
 */
export function useFollowOrder(
  { orderId, purpose, window: popup }: FollowedOrder,
  onDone: (orderId: string) => void,
) {
  const client = useQueryClient();
  const { data: order } = useProviderOrder(orderId);
  const settled = useRef(false);
  const text = ORDER_TOAST[purpose];

  useEffect(() => {
    toast.loading(text.waiting, { id: orderId, duration: Infinity });
    // Leaving the page drops a toast that is still waiting; a settled one stays for its own time.
    return () => {
      if (!settled.current) toast.dismiss(orderId);
    };
  }, [orderId, text]);

  useEffect(() => {
    if (!order || order.status === "PENDING" || settled.current) return;
    settled.current = true;
    const amount =
      `${order.tokenAmount ? formatAmount(order.tokenAmount) : ""} ${TOKEN_SYMBOL}`.trim();
    if (order.status === "CONFIRMED")
      toast.success(text.done(amount), {
        id: orderId,
        duration: SETTLED_TOAST_MS,
      });
    else
      toast.error(order.status === "CANCELLED" ? text.cancelled : text.failed, {
        id: orderId,
        duration: SETTLED_TOAST_MS,
      });
    void client.invalidateQueries({ queryKey: queryKeys.wallet.all });
    onDone(orderId);
  }, [order, orderId, text, client, onDone]);

  useEffect(() => {
    if (!popup) return;
    let closedChecks = 0;
    const timer = window.setInterval(() => {
      const current = client.getQueryData<ProviderOrder>(
        queryKeys.providerOrder.detail(orderId),
      );
      if (settled.current) return;
      if (!popup.closed || !current || current.providerStatus !== null) {
        closedChecks = 0;
        return;
      }
      closedChecks += 1;
      if (closedChecks < 2) return;
      settled.current = true;
      toast(text.abandoned, { id: orderId, duration: SETTLED_TOAST_MS });
      onDone(orderId);
    }, ORDER_CHECK_MS);
    return () => window.clearInterval(timer);
  }, [popup, orderId, text, client, onDone]);
}
