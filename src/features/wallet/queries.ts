import { paymentApi, queryKeys, walletApi, type StartOffRampBody, type StartOnRampBody, type Wallet } from "@/lib/api";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { hasFreshPending } from "./lib/transactions";

// No push from the server: Transak's webhook and Sepolia update the backend, so a wallet with something pending
// polls every 5 s, for up to ten minutes after the newest pending item.
const pollWhilePending = (query: { state: { data?: Wallet } }) => (query.state.data && hasFreshPending(query.state.data, Date.now()) ? 5_000 : false);

export function useMyWallet() {
  return useQuery({ queryKey: queryKeys.wallet.mine(), queryFn: walletApi.getMyWallet, refetchInterval: pollWhilePending, retry: false });
}

export function useOrganizationWallet(orgId: string) {
  return useQuery({ queryKey: queryKeys.wallet.organization(orgId), queryFn: () => walletApi.getOrganizationWallet(orgId), refetchInterval: pollWhilePending, retry: false });
}

export function useStartOnRamp() {
  const client = useQueryClient();
  return useMutation({ mutationFn: (body: StartOnRampBody) => paymentApi.startOnRamp(body), onSettled: () => client.invalidateQueries({ queryKey: queryKeys.wallet.mine() }) });
}

/** Withdraw from the account's own wallet, or the organization's when orgId is given. */
export function useStartOffRamp(orgId?: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: StartOffRampBody) => (orgId ? paymentApi.startOrganizationOffRamp(orgId, body) : paymentApi.startOffRamp(body)),
    onSettled: () => client.invalidateQueries({ queryKey: orgId ? queryKeys.wallet.organization(orgId) : queryKeys.wallet.mine() }),
  });
}

export function useSendDeposit(orgId?: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (orderId: string) => paymentApi.sendDeposit(orderId),
    onSettled: () => client.invalidateQueries({ queryKey: orgId ? queryKeys.wallet.organization(orgId) : queryKeys.wallet.mine() }),
  });
}
