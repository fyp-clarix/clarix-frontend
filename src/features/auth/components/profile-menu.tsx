"use client";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { PlatformRole } from "@/lib/api";
import { Building2Icon, CopyIcon, ExternalLinkIcon, HandHeartIcon, LogOutIcon, ShieldIcon } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { useAuth } from "../hooks/use-auth";

const ROLE_LABEL: Record<PlatformRole, string> = { SYSTEM_ADMIN: "System administrator", MEMBER: "Member" };

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("") || "?";

/** Rounded account button with the signed-in user's details, wallet address and log out (S0 exit check). */
export function ProfileMenu() {
  const { account, logOut } = useAuth();
  if (!account) return null;
  const wallet = account.walletAddress;
  // Same order as homeFor(). Convenience only: the backend enforces every rule.
  const destination =
    account.platformRole === "SYSTEM_ADMIN"
      ? { href: "/admin", label: "Admin", icon: ShieldIcon }
      : account.membership
        ? { href: `/organizations/${account.membership.organizationId}/workspace`, label: "My organization", icon: Building2Icon }
        : { href: "/organizations/apply", label: "Register an organization", icon: Building2Icon };

  async function copyWallet() {
    try {
      await navigator.clipboard.writeText(wallet);
      toast.success("Wallet address copied");
    } catch {
      toast.error("Couldn't copy the address. Select it and copy it instead.");
    }
  }

  async function onLogOut() {
    try {
      await logOut();
      toast.success("Logged out");
    } catch {
      toast.error("Couldn't log out. Try again.");
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Account menu"
        className="rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        <Avatar className="size-9 border border-border">
          <AvatarFallback className="bg-secondary font-mono text-xs font-semibold text-foreground">{initials(account.displayName)}</AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-72">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex flex-col gap-0.5 py-2">
            <span className="text-sm font-medium text-foreground">{account.displayName}</span>
            <span className="truncate text-xs text-muted-foreground">{account.email}</span>
            <span className="mt-1 font-mono text-[10px] tracking-widest text-muted-foreground uppercase">{ROLE_LABEL[account.platformRole]}</span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem render={<Link href={destination.href} />}>
          <destination.icon />
          {destination.label}
        </DropdownMenuItem>
        {/* The system admin doesn't submit requests */}
        {account.platformRole !== "SYSTEM_ADMIN" && (
          <DropdownMenuItem render={<Link href="/requests" />}>
            <HandHeartIcon />
            My requests
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex flex-col gap-1 py-2">
            <span className="font-mono text-[10px] tracking-widest text-muted-foreground uppercase">Wallet · Sepolia testnet</span>
            <span className="font-mono text-xs break-all text-foreground select-all">{wallet}</span>
          </DropdownMenuLabel>
          <DropdownMenuItem onClick={copyWallet}>
            <CopyIcon />
            Copy address
          </DropdownMenuItem>
          <DropdownMenuItem render={<a href={`https://sepolia.etherscan.io/address/${wallet}`} target="_blank" rel="noreferrer" />}>
            <ExternalLinkIcon />
            View on Etherscan
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onClick={onLogOut}>
          <LogOutIcon />
          Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
