import { donationApi, queryKeys, walletApi, type DonateBody, type ListMyDonationsParams } from "@/lib/api";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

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

// No polling: a donation's receipt pushes the donor's wallet over the live stream, which refreshes these lists.
export function useMyDonations(params: ListMyDonationsParams) {
  return useQuery({ queryKey: queryKeys.donation.mine(params), queryFn: () => donationApi.listMyDonations(params) });
}
