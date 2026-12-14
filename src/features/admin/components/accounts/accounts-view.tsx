"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { ChevronLeftIcon, ChevronRightIcon, SearchIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { PAGE_SIZE, useAccounts } from "../../queries";
import { useAccountFilters } from "../../hooks/use-account-filters";
import { AccountStats } from "./account-stats";
import { AccountsTable } from "./accounts-table";
import { StatusDialog, type StatusRequest } from "./status-dialog";

const SEARCH_DELAY_MS = 300;
const number = new Intl.NumberFormat("en-MY");

/** /admin: count tiles, search, the account table and paging. */
export function AccountsView() {
  const { account } = useAuth();
  const { filters, update } = useAccountFilters();
  const [search, setSearch] = useState(filters.q);
  const [statusRequest, setStatusRequest] = useState<StatusRequest>(null);

  // Follow the URL when it changes from outside the box (back/forward, Clear filters)
  const [urlQ, setUrlQ] = useState(filters.q);
  if (filters.q !== urlQ) {
    setUrlQ(filters.q);
    if (search.trim() !== filters.q) setSearch(filters.q); // keep a trailing space the user is still typing
  }

  // Write the search to the URL once typing pauses
  useEffect(() => {
    if (search.trim() === filters.q.trim()) return;
    const id = window.setTimeout(() => update({ q: search }), SEARCH_DELAY_MS);
    return () => window.clearTimeout(id);
  }, [search, filters.q, update]);

  const list = useAccounts({
    search: filters.q,
    status: filters.status,
    page: filters.page,
    pageSize: PAGE_SIZE,
  });
  const total = list.data?.total ?? 0;
  const first = total === 0 ? 0 : (filters.page - 1) * PAGE_SIZE + 1;
  const last = Math.min(filters.page * PAGE_SIZE, total);
  const hasFilters = Boolean(filters.q || filters.status);

  return (
    <div className="space-y-6">
      <h1 className="font-heading text-5xl leading-none font-extrabold text-foreground uppercase">
        Accounts
      </h1>

      <AccountStats
        status={filters.status}
        onSelect={(status) => update({ status })}
      />

      <div className="relative max-w-sm">
        <SearchIcon
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name or email"
          aria-label="Search accounts by name or email"
          className="h-10 rounded-sm pl-9"
        />
      </div>

      <AccountsTable
        rows={list.data?.items}
        isLoading={list.isPending}
        isError={list.isError}
        selfId={account?.id ?? ""}
        onRetry={() => list.refetch()}
        onClearFilters={
          hasFilters ? () => update({ q: "", status: undefined }) : null
        }
        onAction={(row, action) => setStatusRequest({ account: row, action })}
      />

      {total > 0 && (
        <div className="flex items-center justify-between gap-4">
          <span
            className="font-mono text-xs text-muted-foreground tabular-nums"
            aria-live="polite"
          >
            {number.format(first)}–{number.format(last)} of{" "}
            {number.format(total)}
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              className="rounded-sm"
              disabled={filters.page <= 1}
              onClick={() => update({ page: filters.page - 1 })}
            >
              <ChevronLeftIcon aria-hidden="true" />
              Prev
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="rounded-sm"
              disabled={last >= total}
              onClick={() => update({ page: filters.page + 1 })}
            >
              Next
              <ChevronRightIcon aria-hidden="true" />
            </Button>
          </div>
        </div>
      )}

      <StatusDialog
        request={statusRequest}
        onClose={() => setStatusRequest(null)}
      />
    </div>
  );
}
