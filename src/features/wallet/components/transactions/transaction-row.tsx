import { Button } from "@/components/ui/button";
import type { ProviderOrder } from "@/lib/api";
import { StatusLabel } from "@/features/event/components/status-label";
import { dateTimeFormat } from "@/lib/format";
import { shortHex, txUrl } from "@/lib/etherscan";
import { formatAmount } from "@/lib/token-amount";
import { cn } from "@/lib/utils";
import { ArrowDownLeftIcon, ArrowDownToLineIcon, ArrowUpRightIcon, ExternalLinkIcon, LandmarkIcon, SendIcon, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { orderStatus, TRANSFER_STATUS } from "../../constants";
import { titleOf, type Transaction, type TransactionKind } from "../../lib/transactions";

const LOOK: Record<TransactionKind, { icon: LucideIcon; tone: string }> = {
  add: { icon: ArrowDownToLineIcon, tone: "bg-chart-2/15 text-chart-2" },
  withdraw: { icon: LandmarkIcon, tone: "bg-primary/15 text-primary" },
  sent: { icon: ArrowUpRightIcon, tone: "bg-chart-3/15 text-chart-3" },
  received: { icon: ArrowDownLeftIcon, tone: "bg-chart-2/15 text-chart-2" },
};

function HashLink({ hash, label }: { hash: string; label?: string }) {
  return (
    <a href={txUrl(hash)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-mono text-xs underline decoration-border underline-offset-4 hover:text-foreground">
      {label && <span className="font-sans">{label}</span>}
      {shortHex(hash)}
      <ExternalLinkIcon className="size-3" aria-hidden="true" />
      <span className="sr-only">(opens Sepolia Etherscan)</span>
    </a>
  );
}

/** One transaction: what it is, its state, time and hash, with the amount on the right. */
export function TransactionRow({ tx, onSendDeposit }: { tx: Transaction; onSendDeposit: (order: ProviderOrder) => void }) {
  const { icon: Icon, tone } = LOOK[tx.kind];
  const inbound = tx.kind === "add" || tx.kind === "received";

  let status, hash: string | null, amount: string, sub: string | null;
  let hashLabel: string | undefined;
  let detail = null;
  let action = null;
  if ("order" in tx) {
    const { order } = tx;
    status = orderStatus(order);
    // The order's on-chain leg: Transak's delivery into this wallet, or our deposit to Transak for a cash-out.
    if (order.purpose === "ON_RAMP") {
      hash = order.deliveryTxHash;
      hashLabel = "Delivered by Transak";
    } else {
      hash = order.depositTxHash;
      hashLabel = "Sent to Transak";
    }
    const fiat = order.fiatAmount ? `${order.fiatCurrency} ${formatAmount(order.fiatAmount)}` : null;
    if (order.tokenAmount) {
      amount = `${inbound ? "+" : "−"}${formatAmount(order.tokenAmount)} TRNSK`;
      sub = fiat ?? "Quote pending";
    } else {
      // An on-ramp Transak hasn't delivered: Transak decides the TRNSK after its fee.
      amount = fiat ?? "—";
      sub = "TRNSK on arrival";
    }
    if (order.purpose === "OFF_RAMP" && order.status === "PENDING" && !order.depositTxHash) {
      action = (
        <Button size="sm" className="h-7 rounded-sm" variant={order.depositReady ? "default" : "outline"} disabled={!order.depositReady} onClick={() => onSendDeposit(order)}>
          <SendIcon aria-hidden="true" />
          Send TRNSK
        </Button>
      );
    }
  } else {
    const { transfer } = tx;
    status = TRANSFER_STATUS[transfer.status];
    hash = transfer.chainTxHash;
    amount = `${inbound ? "+" : "−"}${formatAmount(transfer.tokenAmount)} TRNSK`;
    sub = null;
    if (transfer.donation) {
      detail = (
        <span className="block text-xs text-muted-foreground">
          {transfer.donation.itemDescription} ·{" "}
          <Link href={`/requests/${transfer.donation.requestId}`} className="underline decoration-border underline-offset-4 hover:text-foreground">
            {transfer.donation.requestTitle}
          </Link>
        </span>
      );
    }
  }

  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3.5 gap-y-1 px-4 py-3">
      <span className={cn("grid size-9 place-items-center rounded-sm [&_svg]:size-4", tone)} aria-hidden="true">
        <Icon />
      </span>
      <span className="grid min-w-0 gap-0.5">
        <span className="text-sm font-semibold text-foreground">{titleOf(tx)}</span>
        {detail}
        <span className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
          <StatusLabel status={status} className="text-xs" />
          <time dateTime={tx.at} className="font-mono tabular-nums">
            {dateTimeFormat.format(new Date(tx.at))}
          </time>
          {hash && <HashLink hash={hash} label={hashLabel} />}
        </span>
      </span>
      <span className="grid justify-items-end gap-1 text-right">
        <span className={cn("font-mono text-sm font-semibold whitespace-nowrap tabular-nums", amount.startsWith("+") ? "text-chart-2" : "text-foreground")}>{amount}</span>
        {sub && <span className="font-mono text-[11px] whitespace-nowrap text-muted-foreground">{sub}</span>}
        {action}
      </span>
    </li>
  );
}
