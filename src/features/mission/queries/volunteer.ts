import {
  queryKeys,
  volunteerApi,
  type ListMyVolunteerAssignmentsParams,
} from "@/lib/api";
import { refreshAid } from "@/lib/refresh-aid";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

// The signed-in account's own offers.

export function useMyVolunteerAssignments(
  params: ListMyVolunteerAssignmentsParams,
) {
  return useQuery({
    queryKey: queryKeys.volunteer.mine(params),
    queryFn: () => volunteerApi.listMyVolunteerAssignments(params),
    placeholderData: keepPreviousData,
  });
}

/** Accepting or declining also changes the mission's volunteers, and the first acceptance starts it. */
export function useAnswerOffer() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({
      offerId,
      answer,
    }: {
      offerId: string;
      answer: "accept" | "decline";
    }) =>
      answer === "accept"
        ? volunteerApi.acceptOffer(offerId)
        : volunteerApi.declineOffer(offerId),
    onSettled: () => refreshAid(client),
  });
}
