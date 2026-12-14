import {
  paymentApi,
  queryKeys,
  walletApi,
  type StartOffRampBody,
  type StartOnRampBody,
} from "@/lib/api";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ORDER_CHECK_MS } from "./constants";

// No polling: Transak's webhook and Sepolia update the backend, which pushes the changed wallet over the live stream
// (features/live writes it into these same cache entries).

export function useMyWallet() {
  return useQuery({
    queryKey: queryKeys.wallet.mine(),
    queryFn: walletApi.getMyWallet,
    retry: false,
  });
}

export function useOrganizationWallet(orgId: string) {
  return useQuery({
    queryKey: queryKeys.wallet.organization(orgId),
    queryFn: () => walletApi.getOrganizationWallet(orgId),
    retry: false,
  });
}

export function useStartOnRamp() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: StartOnRampBody) => paymentApi.startOnRamp(body),
    onSettled: () =>
      client.invalidateQueries({ queryKey: queryKeys.wallet.mine() }),
  });
}

/** Withdraw from the account's own wallet, or the organization's when orgId is given. Its deposit to Transak is the backend's. */
export function useStartOffRamp(orgId?: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: StartOffRampBody) =>
      orgId
        ? paymentApi.startOrganizationOffRamp(orgId, body)
        : paymentApi.startOffRamp(body),
    onSettled: () =>
      client.invalidateQueries({
        queryKey: orgId
          ? queryKeys.wallet.organization(orgId)
          : queryKeys.wallet.mine(),
      }),
  });
}

/** A top-up or withdrawal being waited on: pushed live, and read again every 15 s until it settles. */
export function useProviderOrder(orderId: string) {
  return useQuery({
    queryKey: queryKeys.providerOrder.detail(orderId),
    queryFn: () => paymentApi.getProviderOrder(orderId),
    refetchInterval: (query) =>
      query.state.data?.status === "CONFIRMED" ||
      query.state.data?.status === "FAILED" ||
      query.state.data?.status === "CANCELLED"
        ? false
        : ORDER_CHECK_MS,
    retry: false,
  });
}
