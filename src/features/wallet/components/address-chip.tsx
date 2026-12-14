"use client";

import { addressUrl, shortHex } from "@/lib/etherscan";
import { CopyIcon, ExternalLinkIcon } from "lucide-react";
import { toast } from "sonner";

const iconButton =
  "grid size-7 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring";

/** The wallet's Sepolia address, shortened, with copy and a link to Sepolia Etherscan. */
export function AddressChip({ address }: { address: string }) {
  async function copy() {
    try {
      await navigator.clipboard.writeText(address);
      toast.success("Address copied");
    } catch {
      toast.error("Couldn't copy. Select the address in Etherscan instead.");
    }
  }

  return (
    <span className="inline-flex max-w-full items-center gap-2 rounded-full border border-border bg-card py-1 pr-1.5 pl-3">
      <span className="font-mono text-[10.5px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
        Sepolia
      </span>
      <code
        className="font-mono text-xs whitespace-nowrap text-foreground"
        title={address}
      >
        {shortHex(address)}
      </code>
      <button
        type="button"
        onClick={copy}
        className={iconButton}
        aria-label="Copy wallet address"
      >
        <CopyIcon className="size-3.5" aria-hidden="true" />
      </button>
      <a
        href={addressUrl(address)}
        target="_blank"
        rel="noreferrer"
        className={iconButton}
        aria-label="Open the wallet in Sepolia Etherscan"
      >
        <ExternalLinkIcon className="size-3.5" aria-hidden="true" />
      </a>
    </span>
  );
}
