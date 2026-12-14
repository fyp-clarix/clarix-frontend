import type { AidRequestStatus, ItemType, RequestItemStatus } from "@/lib/api";

export const ITEM_TYPE_LABEL: Record<ItemType, string> = {
  GOODS: "Goods",
  SERVICE: "Service",
  FUNDS: "Funds",
};

export const REQUEST_STATUS: Record<
  AidRequestStatus,
  { label: string; dot: string }
> = {
  OPEN: { label: "Open", dot: "bg-chart-4" },
  TARGET_MET: { label: "Target met", dot: "bg-chart-2" },
};

export const ITEM_STATUS: Record<
  RequestItemStatus,
  { label: string; dot: string }
> = {
  OPEN: { label: "Open", dot: "bg-chart-4" },
  TARGET_MET: { label: "Target met", dot: "bg-chart-2" },
  CLOSED: { label: "Closed", dot: "bg-muted-foreground" },
};

export const REQUEST_LIMITS = { items: 20 } as const;
