import { sessionQuery } from "@/lib/api";
import { useQuery } from "@tanstack/react-query";

/**
 * Whether a session is signed in, read from the auth provider's own cache entry without fetching it: null while that
 * is still loading.
 */
export function useSignedIn(): boolean | null {
  const { data, isPending } = useQuery(sessionQuery);
  return isPending ? null : !!data;
}
