import {
  donationApi,
  queryKeys,
  walletApi,
  type DonateBody,
  type ListMyDonationsParams,
} from "@/lib/api";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

/** The donor's own wallet, for its balance. Same cache entry as the wallet page. */
export function useDonorWallet(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.wallet.mine(),
    queryFn: walletApi.getMyWallet,
    enabled,
    retry: false,
  });
}

/**
 * Donates and waits for the Sepolia receipt (up to about a minute). Refreshes the donor's wallet and donations, and every
 * request and public event view, so the item's progress and receipts update.
 */
export function useDonate(requestId: string, itemId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: DonateBody) =>
      donationApi.donate(requestId, itemId, body),
    onSettled: () =>
      Promise.all(
        [
          queryKeys.wallet.mine(),
          queryKeys.donation.all,
          queryKeys.request.all,
        ].map((queryKey) => client.invalidateQueries({ queryKey })),
      ),
  });
}

// No polling: a donation's receipt pushes the donor's wallet over the live stream, which refreshes these lists.
export function useMyDonations(params: ListMyDonationsParams) {
  return useQuery({
    queryKey: queryKeys.donation.mine(params),
    queryFn: () => donationApi.listMyDonations(params),
  });
}

const CONFIRM_POLL_MS = 3_000;
const settled = (status: string | undefined) =>
  status === "CONFIRMED" || status === "FAILED";

/** A donation still waiting for its Sepolia receipt, read again every few seconds until it is CONFIRMED or FAILED. */
export function useDonationStatus(donationId: string | null) {
  return useQuery({
    queryKey: queryKeys.donation.detail(donationId ?? ""),
    queryFn: () => donationApi.getMyDonation(donationId!),
    enabled: !!donationId,
    refetchInterval: (query) =>
      settled(query.state.data?.status) ? false : CONFIRM_POLL_MS,
  });
}

/**
 * After a donate call that failed in transit (network error or 5xx) the transfer may still have gone: look for the
 * donor's newest donation to this item made since `since`, so the dialog can follow it like any other.
 */
export function useDonationSince(itemId: string, since: number | null) {
  const params = { pageSize: 5 };
  return useQuery({
    queryKey: queryKeys.donation.mine(params),
    queryFn: () => donationApi.listMyDonations(params),
    enabled: since !== null,
    refetchInterval: since !== null ? CONFIRM_POLL_MS : false,
    select: (page) =>
      page.items.find(
        (d) =>
          d.item.id === itemId &&
          since !== null &&
          Date.parse(d.createdAt) >= since - 5_000,
      ) ?? null,
  });
}
