import { donationApi, queryKeys, walletApi, type DonateBody, type DonationList, type ListMyDonationsParams } from "@/lib/api";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isFreshPending } from "./lib/donate";

/** The donor's own wallet, for its balance. Same cache entry as the wallet page. */
export function useDonorWallet(enabled: boolean) {
  return useQuery({ queryKey: queryKeys.wallet.mine(), queryFn: walletApi.getMyWallet, enabled, retry: false });
}

/**
 * Donates and waits for the Sepolia receipt (up to about a minute). Refreshes the donor's wallet and donations, and every
 * request and public event view, so the item's progress and receipts update.
 */
export function useDonate(requestId: string, itemId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: DonateBody) => donationApi.donate(requestId, itemId, body),
    onSettled: () =>
      Promise.all([queryKeys.wallet.mine(), queryKeys.donation.all, queryKeys.request.all].map((queryKey) => client.invalidateQueries({ queryKey }))),
  });
}

// A donation still confirming is checked every 5 s, for ten minutes after it was made.
const pollWhilePending = (query: { state: { data?: DonationList } }) =>
  query.state.data?.items.some((d) => d.status === "PENDING" && isFreshPending(d.createdAt, Date.now())) ? 5_000 : false;

export function useMyDonations(params: ListMyDonationsParams) {
  return useQuery({ queryKey: queryKeys.donation.mine(params), queryFn: () => donationApi.listMyDonations(params), refetchInterval: pollWhilePending });
}
