"use client";

import { FilterSortBar } from "@/components/table/filter-sort-bar";
import type { ProviderOrder, Wallet } from "@/lib/api";
import { ArrowLeftRightIcon, SearchXIcon } from "lucide-react";
import { useState } from "react";
import { selectTransactions, toTransactions, type TransactionFilter, type TransactionSort } from "../../lib/transactions";
import { TransactionRow } from "./transaction-row";

const SORTS = [
  { value: "newest", label: "Newest" },
  { value: "oldest", label: "Oldest" },
  { value: "largest", label: "Largest" },
];

/** Transak orders and donations as one list, searched, filtered and sorted here. */
export function TransactionList({ wallet, canAddFunds, onSendDeposit }: { wallet: Wallet; canAddFunds: boolean; onSendDeposit: (order: ProviderOrder) => void }) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<TransactionFilter>("all");
  const [sort, setSort] = useState<TransactionSort>("newest");

  const all = toTransactions(wallet);
  const shown = selectTransactions(all, { query: search, filter, sort });
  const types = [
    { value: "all", label: "All" },
    ...(canAddFunds ? [{ value: "add", label: "Add funds" }] : []),
    { value: "withdraw", label: "Withdrawals" },
    { value: "donations", label: "Donations" },
  ];

  return (
    <section aria-labelledby="transactions-heading" className="grid gap-3">
      <h2 id="transactions-heading" className="font-heading text-2xl leading-none font-extrabold text-foreground uppercase">
        Transactions
      </h2>
      {all.length === 0 ? (
        <div className="grid justify-items-center gap-2 rounded-sm border border-dashed border-border px-5 py-12 text-center text-sm text-muted-foreground">
          <ArrowLeftRightIcon className="size-6" aria-hidden="true" />
          <p className="font-medium text-foreground">No transactions yet</p>
        </div>
      ) : (
        <>
          <FilterSortBar
            search={search}
            onSearch={setSearch}
            placeholder="Search transactions"
            groups={[{ key: "type", title: "Type", options: types }]}
            filters={{ type: filter }}
            onFilter={(_, value) => setFilter(value as TransactionFilter)}
            onClear={() => {
              setSearch("");
              setFilter("all");
            }}
            sorts={SORTS}
            sort={sort}
            onSort={(value) => setSort(value as TransactionSort)}
          />
          {shown.length === 0 ? (
            <div className="grid justify-items-center gap-2 rounded-sm border border-dashed border-border px-5 py-10 text-center text-sm text-muted-foreground">
              <SearchXIcon className="size-6" aria-hidden="true" />
              <p className="font-medium text-foreground">No matches</p>
            </div>
          ) : (
            <ul className="divide-y divide-border overflow-hidden rounded-sm border border-border bg-card">
              {shown.map((tx) => (
                <TransactionRow key={`${tx.kind}-${tx.id}`} tx={tx} onSendDeposit={onSendDeposit} />
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
