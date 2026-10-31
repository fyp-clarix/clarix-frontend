import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "./use-auth";

/** Sends a signed-in visitor on to target once the session has loaded; also runs right after sign-in. */
export function useSignedInRedirect(target: string) {
  const { account, isLoading } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (!isLoading && account) router.replace(target);
  }, [account, isLoading, router, target]);
}
