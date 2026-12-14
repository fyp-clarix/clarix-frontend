import { formatAmount, TOKEN_SYMBOL } from "@/lib/token-amount";
import type { ReactNode } from "react";

/** The token balance (shown as USDC), full width, with the wallet's actions on the right. */
export function BalanceCard({
  trnsk,
  actions,
}: {
  trnsk: string;
  actions: ReactNode;
}) {
  return (
    <section
      aria-label="Balance"
      className="grid items-end gap-4 rounded-sm border border-border bg-card px-5 py-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:px-6"
    >
      <div className="grid gap-1.5">
        <span className="font-mono text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
          Balance
        </span>
        <span className="flex items-baseline gap-2 font-heading text-[clamp(3rem,8vw,4.75rem)] leading-[0.85] font-extrabold text-foreground tabular-nums">
          {formatAmount(trnsk)}
          <span className="font-mono text-sm font-medium tracking-normal text-muted-foreground">
            {TOKEN_SYMBOL}
          </span>
        </span>
      </div>
      <div className="flex flex-wrap gap-2">{actions}</div>
    </section>
  );
}
