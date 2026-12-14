"use client";

import { useFollowOrder, type FollowedOrder } from "../hooks/use-follow-order";

/** Renders nothing: one per order being waited on, so each keeps its own toast. */
export function OrderFollower({
  order,
  onDone,
}: {
  order: FollowedOrder;
  onDone: (orderId: string) => void;
}) {
  useFollowOrder(order, onDone);
  return null;
}
