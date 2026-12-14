import type { VerificationStatus } from "@/lib/api";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback } from "react";

export type ReviewStatus = Extract<
  VerificationStatus,
  "PENDING" | "VERIFIED" | "REJECTED"
>;

const STATUSES: readonly ReviewStatus[] = ["PENDING", "VERIFIED", "REJECTED"];

/** The review tab and page live in the URL (?status=&page=), so back/forward and reloads keep the view. */
export function useReviewFilters() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const raw = params.get("status");
  const status: ReviewStatus = STATUSES.find((s) => s === raw) ?? "PENDING";
  const page = Math.max(1, Number.parseInt(params.get("page") ?? "1", 10) || 1);

  const update = useCallback(
    (next: { status?: ReviewStatus; page?: number }) => {
      const qs = new URLSearchParams(params);
      if (next.status) {
        qs.set("status", next.status);
        qs.delete("page"); // a new tab starts again at page 1
      }
      if (next.page !== undefined) {
        if (next.page > 1) qs.set("page", String(next.page));
        else qs.delete("page");
      }
      const query = qs.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, {
        scroll: false,
      });
    },
    [params, pathname, router],
  );

  return { status, page, update };
}
