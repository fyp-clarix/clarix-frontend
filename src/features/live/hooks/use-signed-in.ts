import { queryKeys, type Account } from "@/lib/api";
import { skipToken, useQuery } from "@tanstack/react-query";

/**
 * Whether a session is signed in, read from the auth provider's own cache entry without fetching it: null while that
 * is still loading.
 */
export function useSignedIn(): boolean | null {
  const { data, isPending } = useQuery<Account | null>({ queryKey: queryKeys.auth.me(), queryFn: skipToken });
  return isPending ? null : !!data;
}
