import type { PublicRequestItem } from "@/lib/api";
import { shortHex, txUrl } from "@/lib/etherscan";
import { dateTimeFormat } from "@/lib/format";
import { formatAmount, TOKEN_SYMBOL } from "@/lib/token-amount";
import { CheckIcon, ExternalLinkIcon } from "lucide-react";

type Receipt = PublicRequestItem["receipts"][number];

/**
 * A funds item's confirmed donations: amount, time and Sepolia transaction. Donors are never named. A receipt shows the
 * tokens reached the recipient's wallet, not how they were spent.
 */
export function Receipts({ receipts }: { receipts: Receipt[] }) {
  if (!receipts.length) return null;
  return (
    <div className="grid gap-1 border-t border-border pt-2.5">
      <span className="font-mono text-[10.5px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
        Received in the recipient&apos;s wallet
      </span>
      <ul className="divide-y divide-dashed divide-border">
        {receipts.map((r) => (
          <li
            key={r.id}
            className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1.5 text-xs"
          >
            <span
              className="grid size-5 place-items-center rounded-full bg-chart-2/15 text-chart-2"
              aria-hidden="true"
            >
              <CheckIcon className="size-3" />
            </span>
            <span className="font-mono font-semibold text-foreground tabular-nums">
              {formatAmount(r.tokenAmount)} {TOKEN_SYMBOL}
            </span>
            <time dateTime={r.confirmedAt} className="text-muted-foreground">
              {dateTimeFormat.format(new Date(r.confirmedAt))}
            </time>
            <a
              href={txUrl(r.chainTxHash)}
              target="_blank"
              rel="noreferrer"
              className="ml-auto inline-flex items-center gap-1 font-mono text-muted-foreground underline decoration-border underline-offset-4 hover:text-foreground"
            >
              {shortHex(r.chainTxHash)}
              <ExternalLinkIcon className="size-3" aria-hidden="true" />
              <span className="sr-only">(opens Sepolia Etherscan)</span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
